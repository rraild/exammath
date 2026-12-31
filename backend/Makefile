.PHONY: lint format test

format:
	cd .. && python -m ruff check --fix backend
	cd .. && python -m ruff format backend

lint:
	cd .. && python -m ruff check backend
	cd .. && python -m ruff format --check backend
	cd .. && python -m mypy --config-file backend/pyproject.toml backend

test:
	cd .. && python -m pytest backend/tests --cov=backend --cov-config=backend/pyproject.toml --cov-report=term-missing --cov-fail-under=85
