from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock

import bcrypt
import jwt
import pytest

from backend import turnstile
from backend.auth import ALGORITHM, SECRET_KEY, hash_password, verify_password
from backend.tests.conftest import _make_user, auth_headers, make_task


@pytest.mark.parametrize("field", ["sub", "exp", "token_version", "bad_id"])
async def test_invalid_claims_are_unauthorized(client, student, field):
    user, _ = student
    claims = {
        "sub": str(user.id),
        "exp": datetime.now(timezone.utc) + timedelta(days=1),
        "token_version": user.token_version,
    }
    if field == "bad_id":
        claims["sub"] = "invalid"
    else:
        del claims[field]
    token = jwt.encode(claims, SECRET_KEY, algorithm=ALGORITHM)
    assert (
        await client.get("/api/auth/me", headers=auth_headers(token))
    ).status_code == 401


def test_password_compatibility():
    password = "myTestPassword!"
    legacy = bcrypt.hashpw(
        password.encode(), bcrypt.gensalt(rounds=4)
    ).decode()
    assert verify_password(password, legacy)
    assert not verify_password("wrong", legacy)
    assert hash_password(password).startswith("$argon2id$")
    assert not verify_password(password, "broken")


@pytest.mark.parametrize(
    ("secret", "token", "expected"),
    [
        ("", "token", 503),
        ("configured", None, 400),
        ("configured", "rejected", 400),
        ("configured", "ok", 401),
    ],
)
async def test_production_turnstile(
    client, monkeypatch, secret, token, expected
):
    monkeypatch.setattr(turnstile, "IS_PROD", True)
    monkeypatch.setattr(turnstile, "TURNSTILE_SECRET", secret)
    import httpx

    result = httpx.Response(
        200,
        json={"success": token == "ok"},
        request=httpx.Request("POST", turnstile.VERIFY_URL),
    )
    post = AsyncMock(return_value=result)
    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    response = await client.request(
        "POST",
        "/api/auth/login",
        json={
            "username": "absent",
            "password": "unknown",
            "turnstile_token": token,
        },
    )
    assert response.status_code == expected
    assert post.await_count == int(bool(secret and token))


@pytest.mark.parametrize("suffix", ["", "/details"])
async def test_class_requires_membership(
    client, db_session, classroom, student, suffix
):
    _, outsider = await _make_user(db_session)
    url = f"/api/classes/{classroom.id}{suffix}"
    assert (
        await client.get(url, headers=auth_headers(outsider))
    ).status_code == 403
    assert (
        await client.get(url, headers=auth_headers(student[1]))
    ).status_code == 200


async def test_private_files(
    client, db_session, classroom, teacher, student, admin
):
    task = await make_task(db_session)
    headers = auth_headers(student[1])
    draft = await client.post(
        "/api/solutions", json={"task_id": task.id}, headers=headers
    )
    upload = await client.post(
        f"/api/solutions/upload/{draft.json()['id']}",
        headers=headers,
        files={"file": ("work.txt", b"notes", "text/plain")},
    )
    assert upload.status_code == 200
    url = f"/api/solutions/files/{upload.json()['id']}"
    assert (await client.get(url)).status_code == 401
    assert (
        await client.get("/uploads/" + upload.json()["filename"])
    ).status_code == 404
    for _, token in (student, teacher, admin):
        res = await client.get(url, headers=auth_headers(token))
        assert res.content == b"notes"
        assert "no-store" in res.headers["cache-control"]
    for role in ["student", "teacher"]:
        _, other = await _make_user(db_session, role)
        assert (
            await client.get(url, headers=auth_headers(other))
        ).status_code == 404


async def test_teacher_scope(client, db_session, classroom, teacher, student):
    _, other = await _make_user(db_session, "teacher")
    headers = auth_headers(other)
    task = await make_task(db_session)
    await client.post(
        "/api/solutions/check",
        json={"task_id": task.id, "answer": "4"},
        headers=auth_headers(student[1]),
    )
    assert (
        await client.get(f"/api/solutions/task/{task.id}/all", headers=headers)
    ).json() == []
    assert (
        await client.get(
            f"/api/profile/user/{student[0].id}/history", headers=headers
        )
    ).status_code == 403
    data = {
        "title": "Контрольная",
        "class_id": classroom.id,
        "task_ids": [task.id],
    }
    assert (
        await client.post("/api/teacher/variants", json=data, headers=headers)
    ).status_code == 403
    created = await client.post(
        "/api/teacher/variants", json=data, headers=auth_headers(teacher[1])
    )
    assert created.status_code == 200
    url = f"/api/variants/{created.json()['id']}/student/{student[0].id}/solutions"
    assert (await client.get(url, headers=headers)).status_code == 403
    assert (await client.get(url, headers=auth_headers(teacher[1]))).json()[0][
        "is_correct"
    ] is True


async def test_variant_visibility_and_edit(
    client, admin, student, classroom, db_session
):
    task = await make_task(db_session)
    headers = auth_headers(admin[1])
    viewer = auth_headers(student[1])
    response = await client.post(
        "/api/variants",
        headers=headers,
        json={
            "title": "Вариант",
            "task_ids": [task.id],
            "class_id": classroom.id,
        },
    )
    url = f"/api/variants/{response.json()['id']}"
    assert (await client.get(url, headers=viewer)).status_code == 200
    for change, visible in [
        ({"title": "Новый"}, True),
        ({"class_id": None}, False),
        ({"is_public": True}, True),
    ]:
        assert (
            await client.put(url, headers=headers, json=change)
        ).status_code == 200
        assert (await client.get(url, headers=viewer)).status_code == (
            200 if visible else 403
        )
        assert (
            bool((await client.get("/api/variants", headers=viewer)).json())
            == visible
        )


async def test_draft_does_not_count_as_attempt(client, student, db_session):
    task = await make_task(db_session)
    headers = auth_headers(student[1])
    await client.post(
        "/api/solutions", headers=headers, json={"task_id": task.id}
    )
    for answer in ["0", "4", "4"]:
        response = await client.post(
            "/api/solutions/check",
            headers=headers,
            json={"task_id": task.id, "answer": answer},
        )
        assert response.status_code == 200
    await db_session.refresh(task)
    assert (task.total_attempts, task.solved_count) == (1, 1)


async def test_shared_task_filters_and_clear_answer(client, admin, db_session):
    task = await make_task(db_session, answer="42")
    headers = auth_headers(admin[1])
    update = await client.put(
        f"/api/admin/tasks/{task.id}", headers=headers, json={"answer": None}
    )
    assert update.json()["answer"] is None
    for url in ["/api/tasks", "/api/admin/tasks"]:
        result = await client.get(
            url, headers=headers, params={"filter": "no_answer"}
        )
        item = result.json()["tasks"][0]
        assert item["id"] == task.id
        assert ("answer" in item) == ("admin" in url)
        assert (
            await client.get(
                url, headers=headers, params={"search": "a" * 101}
            )
        ).status_code == 422


async def test_class_summary_includes_assigned_variants(
    client, student, teacher, classroom
):
    response = await client.post(
        "/api/variants",
        headers=auth_headers(teacher[1]),
        json={"title": "Тренировка", "class_id": classroom.id, "task_ids": []},
    )
    headers = auth_headers(student[1])
    summary = (
        await client.get("/api/classes/details", headers=headers)
    ).json()
    detail = (
        await client.get(
            f"/api/classes/{classroom.id}/details", headers=headers
        )
    ).json()
    assert summary == [detail]
    assert detail["assignments"][0]["variant_id"] == response.json()["id"]
    assert detail["members"][0]["role"] == "teacher"
    classes = (await client.get("/api/classes", headers=headers)).json()
    assert all(not m.get("email") for m in classes[0]["members"])


async def test_vote_can_be_removed(client, student, db_session):
    task = await make_task(db_session)
    url = f"/api/tasks/{task.id}/vote"
    headers = auth_headers(student[1])
    for vote in ["like", "dislike", None]:
        result = await client.post(url, headers=headers, json={"vote": vote})
        assert result.json() == {
            "likes": int(vote == "like"),
            "dislikes": int(vote == "dislike"),
            "user_vote": vote,
        }
        assert (await client.get(url, headers=headers)).json() == {
            "vote": vote
        }


async def test_draft_is_not_a_failed_attempt(client, student, db_session):
    task = await make_task(db_session)
    headers = auth_headers(student[1])
    await client.post(
        "/api/solutions", headers=headers, json={"task_id": task.id}
    )
    assert (
        await client.get("/api/profile/history", headers=headers)
    ).json() == []


async def test_captcha_service_unavailable(client, monkeypatch):
    import httpx

    monkeypatch.setattr(turnstile, "TURNSTILE_SECRET", "configured")
    monkeypatch.setattr(
        httpx.AsyncClient,
        "post",
        AsyncMock(side_effect=httpx.TimeoutException("timeout")),
    )
    response = await client.request(
        "POST",
        "/api/auth/login",
        json={
            "username": "user",
            "password": "password",
            "turnstile_token": "test",
        },
    )
    assert response.status_code == 503


async def test_production_requires_turnstile_before_connecting_to_db(
    monkeypatch,
):
    from backend import main

    monkeypatch.setattr(main, "IS_PROD", True)
    monkeypatch.setattr(main, "TURNSTILE_SECRET", "")
    with pytest.raises(RuntimeError, match="TURNSTILE_SECRET_KEY"):
        async with main.lifespan(main.app):
            pytest.fail("Production could start without a challenge secret")


def test_production_requires_strong_signing_key(monkeypatch):
    from backend.core import config

    monkeypatch.setattr(config, "IS_PROD", True)
    monkeypatch.setenv("SECRET_KEY", "short")
    with pytest.raises(ValueError, match="SECRET_KEY"):
        config._secret_key()


async def test_assignment_can_be_edited_and_reordered(
    client, db_session, teacher, classroom
):
    first = await make_task(db_session)
    second = await make_task(db_session)
    headers = auth_headers(teacher[1])
    create = await client.post(
        "/api/variants",
        headers=headers,
        json={
            "title": "А",
            "task_ids": [first.id, second.id],
            "class_id": classroom.id,
        },
    )
    url = f"/api/variants/{create.json()['id']}"
    response = await client.put(
        url, headers=headers, json={"task_ids": [second.id, first.id]}
    )
    assert response.status_code == 200
    assert [task["id"] for task in response.json()["tasks"]] == [
        second.id,
        first.id,
    ]
    assert response.json()["class_id"] == classroom.id


@pytest.mark.parametrize("target", ["solution", "me", "admin"])
async def test_removal_cleans_attachments(
    client, db_session, student, admin, target, tmp_path
):
    headers = auth_headers(student[1])
    task = await make_task(db_session)
    draft = await client.post(
        "/api/solutions", json={"task_id": task.id}, headers=headers
    )
    solution_id = draft.json()["id"]
    upload = await client.post(
        f"/api/solutions/upload/{solution_id}",
        headers=headers,
        files={"file": ("work.txt", b"notes", "text/plain")},
    )
    path = tmp_path / "uploads" / upload.json()["filename"]
    assert path.is_file()
    if target == "solution":
        response = await client.delete(
            f"/api/solutions/{solution_id}", headers=headers
        )
    elif target == "me":
        response = await client.delete("/api/profile/me", headers=headers)
    else:
        response = await client.delete(
            f"/api/admin/users/{student[0].id}", headers=auth_headers(admin[1])
        )
    assert response.status_code == 200
    assert not path.exists()


async def test_validation_does_not_echo_password(client):
    res = await client.post(
        "/api/auth/register",
        json={
            "username": "user",
            "email": "a@example.com",
            "password": "private",
        },
    )
    assert res.status_code == 422
    assert "private" not in res.text
    assert res.json()["detail"][0]["loc"] == ["body", "password"]


def test_storage_rejects_parent_paths():
    from backend.services.attachments import attachment_path

    assert attachment_path("../other") is None


async def test_class_deletion_preserves_private_variants(
    client, admin, student, teacher, classroom
):
    teacher_headers = auth_headers(teacher[1])
    response = await client.post(
        "/api/variants",
        headers=teacher_headers,
        json={
            "title": "Сохранить",
            "class_id": classroom.id,
            "task_ids": [],
            "is_public": False,
        },
    )
    url = f"/api/variants/{response.json()['id']}"
    deleted = await client.delete(
        f"/api/classes/{classroom.id}", headers=auth_headers(admin[1])
    )
    assert deleted.status_code == 200
    variant = await client.get(url, headers=teacher_headers)
    assert variant.status_code == 200
    assert variant.json()["class_id"] is None
    assert (
        await client.get(url, headers=auth_headers(student[1]))
    ).status_code == 403


async def test_class_owner_cannot_be_deleted_while_class_exists(
    client, admin, classroom, db_session
):
    await db_session.commit()
    headers = auth_headers(admin[1])
    result = await client.delete("/api/profile/me", headers=headers)
    assert result.status_code == 409
    assert (
        await client.get("/api/classes", headers=headers)
    ).status_code == 200
