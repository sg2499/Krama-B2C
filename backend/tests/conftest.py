"""The tests run on Postgres, on tables made by the migrations, and only on a
database that is on this computer and named as a test one: they empty it."""

import os
import secrets

import pytest
from sqlalchemy.engine import make_url

pytest_plugins = ["tests.every_file_reports"]

_url = os.environ.get("TEST_DATABASE_URL") or pytest.exit("Set TEST_DATABASE_URL to a local Postgres database.", 2)
_where = make_url(_url)
if _where.host not in ("localhost", "127.0.0.1") or not (_where.database or "").endswith("_test"):
    pytest.exit("The tests empty their database. They run only on a local one whose name ends in _test.", 2)

FAMILIES = "https://home.krama.example"
CONTROL = "https://control.home.krama.example"
# Set before the app is loaded, which reads them once. Not "development": the
# tests see the server as it is on Render.
os.environ.update(
    DATABASE_URL=_url,
    SECRET_KEY=secrets.token_urlsafe(48),
    FAMILIES_ORIGIN=FAMILIES,
    CONTROL_ORIGIN=CONTROL,
    ENVIRONMENT="production",
)

from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from alembic import command
from app.database import SessionLocal, engine
from app.limits import counter
from app.main import app

ALEMBIC = Config("alembic.ini")
HOME = {"Origin": FAMILIES, "X-Krama-Home": "1", "CF-Connecting-IP": "203.0.113.7"}


def empty_database() -> None:
    engine.dispose()
    with engine.begin() as db:
        db.execute(text("drop schema public cascade"))
        db.execute(text("create schema public"))


@pytest.fixture(scope="session", autouse=True)
def tables():
    empty_database()
    command.upgrade(ALEMBIC, "head")
    yield


@pytest.fixture(autouse=True)
def nothing_left_over():
    counter.forget()
    yield
    with engine.begin() as db:
        db.execute(text("delete from faults"))
        db.execute(text("delete from purpose"))


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def home():
    """A page of the families' site."""
    with TestClient(app, base_url="https://api.test", headers=HOME) as client:
        yield client


@pytest.fixture
def anyone():
    """Somebody else: no Origin and no header."""
    with TestClient(app, base_url="https://api.test") as client:
        yield client
