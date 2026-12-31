FROM python:3.15-slim

WORKDIR /app
ENV PYTHONPATH=/app PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && pip check

RUN groupadd --gid 10001 exammath && useradd --uid 10001 --gid exammath --no-create-home exammath \
    && install -d -o exammath -g exammath /app/uploads
COPY . /app/backend/
USER exammath

EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
