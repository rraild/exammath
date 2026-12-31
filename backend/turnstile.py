from fastapi import HTTPException
import httpx

from backend.core.config import IS_PROD, TURNSTILE_SECRET

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


async def verify_turnstile(token: str | None) -> None:
    if not TURNSTILE_SECRET:
        if IS_PROD:
            raise HTTPException(503, "Проверка временно недоступна")
        return
    if not token:
        raise HTTPException(400, "Пожалуйста, пройдите проверку")

    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.post(
                VERIFY_URL,
                data={"secret": TURNSTILE_SECRET, "response": token},
            )
            response.raise_for_status()
            result = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(503, "Проверка временно недоступна") from exc
    if not isinstance(result, dict) or result.get("success") is not True:
        raise HTTPException(400, "Капча не пройдена")
