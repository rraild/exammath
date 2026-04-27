from httpx import AsyncClient
import pytest


def get_auth_headers(response):
    token = response.cookies.get("access_token")
    return {"Authorization": f"Bearer {token}"} if token else {}


@pytest.mark.asyncio
async def test_update_full_name(client: AsyncClient):
    await client.post(
        "/api/auth/register",
        json={
            "username": "nameuser",
            "email": "name@mail.ru",
            "password": "Password123!",
        },
    )
    login_resp = await client.post(
        "/api/auth/login",
        json={"username": "nameuser", "password": "Password123!"},
    )

    headers = get_auth_headers(login_resp)
    resp = await client.put(
        "/api/profile/me", json={"full_name": "Иван Иванов"}, headers=headers
    )
    assert resp.status_code == 200
    assert resp.json()["full_name"] == "Иван Иванов"


@pytest.mark.asyncio
async def test_change_password_token_revocation(client: AsyncClient):
    await client.post(
        "/api/auth/register",
        json={
            "username": "passuser",
            "email": "pass@mail.ru",
            "password": "Password123!",
        },
    )
    login_resp = await client.post(
        "/api/auth/login",
        json={"username": "passuser", "password": "Password123!"},
    )
    assert login_resp.status_code == 200

    headers = get_auth_headers(login_resp)

    resp = await client.post(
        "/api/profile/change-password",
        json={
            "old_password": "Password123!",
            "new_password": "NewPassword123!",
        },
        headers=headers,
    )
    assert resp.status_code == 200

    # Пытаемся зайти со старым токеном
    me_resp = await client.get("/api/auth/me", headers=headers)
    assert me_resp.status_code == 401


@pytest.mark.asyncio
async def test_delete_account(client: AsyncClient):
    await client.post(
        "/api/auth/register",
        json={
            "username": "deluser",
            "email": "del@mail.ru",
            "password": "Password123!",
        },
    )
    login_resp = await client.post(
        "/api/auth/login",
        json={"username": "deluser", "password": "Password123!"},
    )

    headers = get_auth_headers(login_resp)
    resp = await client.delete("/api/profile/me", headers=headers)
    assert resp.status_code == 200

    me_resp = await client.get("/api/auth/me", headers=headers)
    assert me_resp.status_code == 401


@pytest.mark.asyncio
async def test_public_profile_hides_email(client: AsyncClient):
    reg = await client.post(
        "/api/auth/register",
        json={
            "username": "pubuser",
            "email": "pub@mail.ru",
            "password": "Password123!",
        },
    )
    user_id = reg.json()["id"]

    # Не добавляем заголовки, запрос идет от анонима
    resp = await client.get(f"/api/profile/user/{user_id}")
    assert resp.status_code == 200
    data = resp.json()
    assert "email" not in data


@pytest.mark.asyncio
async def test_rate_limiting_login(client: AsyncClient):
    for _ in range(10):
        await client.post(
            "/api/auth/login", json={"username": "dummy", "password": "123"}
        )
    resp = await client.post(
        "/api/auth/login", json={"username": "dummy", "password": "123"}
    )
    assert resp.status_code == 429
