import os
import secrets

from dotenv import load_dotenv

load_dotenv()
ENV = os.getenv("ENV", "production")
IS_PROD = ENV != "development"


def _secret_key() -> str:
    key = os.getenv("SECRET_KEY")
    if key:
        if IS_PROD and len(key.encode()) < 32:
            raise ValueError("SECRET_KEY must be at least 32 bytes")
        return key
    if IS_PROD:
        raise ValueError("SECRET_KEY must be set in production")
    return secrets.token_urlsafe(32)


SECRET_KEY = _secret_key()
DATABASE_URL = os.getenv("DATABASE_URL", "")
if not DATABASE_URL:
    raise ValueError("DATABASE_URL must be set")

TURNSTILE_SECRET = os.getenv("TURNSTILE_SECRET_KEY", "").strip()
CORS_ORIGINS = ["https://exammath.ru", "https://www.exammath.ru"]
if not IS_PROD:
    CORS_ORIGINS.extend(["http://localhost:3000", "http://127.0.0.1:3000"])

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
