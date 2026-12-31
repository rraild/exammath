# ExamMath

[![CI](https://github.com/rraild/exammath/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rraild/exammath/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-20232a?logo=react)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![MariaDB](https://img.shields.io/badge/MariaDB-11-003545?logo=mariadb)
[![Ruff](https://img.shields.io/badge/Code%20style-Ruff-261230?logo=ruff)](backend/pyproject.toml)

**[Решать задания](https://exammath.ru/tasks)** · [Пример данных](backend/tests/fixtures/tasks.json) · [Разработка и выпуск](docs/operations.md)

ExamMath помогает готовиться к профильному ЕГЭ по математике. Задания собраны из открытого банка ФИПИ и загружаются на сайт из JSON.

- **Ученики** ищут задачи по тексту и номеру, проверяют ответы, сохраняют черновики с рисунками и следят за прогрессом.
- **Учителя** создают варианты, назначают их классам и проверяют работы учеников своих классов.
- **Администраторы** создают классы, управляют участниками и редактируют задания.

## Локальный запуск

Понадобятся Docker Compose v2 и оболочка с OpenSSL и sed. В Windows команды можно выполнить в WSL. Запускайте их из корня репозитория.

```sh
sh scripts/init-env.sh
docker compose up --build --wait
docker compose cp backend/tests/fixtures/tasks.json backend:/tmp/tasks.json
docker compose exec -T backend python -m backend.import_json /tmp/tasks.json
```

Откройте [банк заданий](http://localhost:3000/tasks), зарегистрируйтесь и введите `4` в ответ на демонстрационную задачу. Результат появится в профиле. Состояние API можно проверить по адресу [localhost:8000/api/health](http://localhost:8000/api/health).

Скрипт один раз создаёт локальный `.env` со случайными паролями. При повторном запуске достаточно `docker compose up --wait`. Команда `docker compose down` остановит сервисы и сохранит данные в томах.

## Загрузка банка

Полная выгрузка и парсер в репозиторий не входят. Для импорта своего банка замените путь к демонстрационному файлу в команде `docker compose cp` на путь к JSON в UTF-8 и повторите импорт. Используйте отдельную базу для тестов.

Импорт сопоставляет задания по полю `id`. Повторная загрузка обновляет существующие записи. Пустое поле `answer` сохраняет ранее исправленный ответ.

## Структура

| Каталог | Назначение |
| --- | --- |
| [frontend/src](frontend/src) | Страницы Next.js, компоненты, авторизация и клиент API |
| [backend/api](backend/api) и [backend/schemas](backend/schemas) | Маршруты FastAPI, проверка запросов и форматы ответов |
| [backend/services](backend/services) | Правила проверки заданий, работы с классами и доступа к решениям |
| [backend/domain](backend/domain) и [backend/repositories](backend/repositories) | Модели SQLAlchemy и запросы к базе |
| [backend/tests](backend/tests), [frontend/src/__tests__](frontend/src/__tests__), [frontend/e2e](frontend/e2e) | Тесты API, интерфейса и пользовательских сценариев |
| [nginx](nginx) и [.github/workflows](.github/workflows) | Обратный прокси, проверки и публикация образов |
