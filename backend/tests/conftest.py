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
    CONTACT_KEY=secrets.token_urlsafe(48),
    EMAIL_HOST="mail.krama.example",
    EMAIL_NAME="nobody",
    EMAIL_PASSWORD="only-here",
    EMAIL_FROM="codes@home.krama.example",
    EMAIL_ONLY_TO="meera@example.com, farhan@example.com",
)

from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from alembic import command
from app import clock, mail, outbox, two_step
from app.control_log import What, write
from app.database import Base, SessionLocal, engine, owner_engine
from app.joining.gate import SWITCH
from app.joining.tables import Switch
from app.limits import counter
from app.main import app
from app.purpose import Purpose
from app.staff import Role, Staff
from app.staff_sign_in import make_start_code
from scripts import families

ALEMBIC = Config("alembic.ini")
HOME = {"Origin": FAMILIES, "X-Krama-Home": "1", "CF-Connecting-IP": "203.0.113.7"}


def empty_database() -> None:
    engine.dispose()
    with owner_engine.begin() as db:
        db.execute(text("drop schema public cascade"))
        db.execute(text("create schema public"))


@pytest.fixture(scope="session", autouse=True)
def tables():
    empty_database()
    command.upgrade(ALEMBIC, "head")
    yield


@pytest.fixture(autouse=True)
def no_worker(monkeypatch):
    """A test does the worker's work itself, when it wants it done."""
    monkeypatch.setattr(outbox.Worker, "start", lambda self: None)


@pytest.fixture(autouse=True)
def nothing_left_over():
    counter.forget()
    yield
    # As the owner: the server's own user can't take a line out of Change History.
    with owner_engine.begin() as db:
        everything = ", ".join(t.name for t in Base.metadata.sorted_tables)
        db.execute(text(f"truncate {everything}"))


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


# --- the people at Krama ----------------------------------------------------------

DESK = {"Origin": CONTROL, "X-Krama-Home": "1", "CF-Connecting-IP": "203.0.113.50"}
PASSWORD = "seven green kettles sing"


class Clock:
    """Time that moves only when a test says so."""

    def __init__(self) -> None:
        self.at = 1_800_000_000.0

    def go(self, *, seconds: float = 0, minutes: float = 0, hours: float = 0) -> None:
        self.at += seconds + 60 * minutes + 3600 * hours


@pytest.fixture
def time(monkeypatch):
    held = Clock()
    monkeypatch.setattr(clock, "seconds", lambda: held.at)
    return held


class Person:
    """Somebody at Krama, with a browser and a phone. Everything goes through the
    server, the way they would do it (T10)."""

    def __init__(self, time: Clock, sign_in_name: str, start_code: str) -> None:
        self.time, self.sign_in_name, self.start_code = time, sign_in_name, start_code
        self.password, self.secret, self.back_up = PASSWORD, "", []
        self.browser = self.another()

    def another(self, network: str = "203.0.113.50", device: str = "Chrome/143 Windows") -> TestClient:
        """Another browser, signed in to nothing."""
        headers = {**DESK, "CF-Connecting-IP": network, "User-Agent": device}
        return TestClient(app, base_url="https://api.test", headers=headers)

    def code(self) -> str:
        """The next one the phone shows. The last is used up, so time goes on."""
        self.time.go(seconds=30)
        return two_step.code_at(self.secret, int(self.time.at // 30))

    def wrong_code(self, secret: str = "") -> str:
        """Never a right one by accident. Six zeros are, about once in 300,000 tries,
        and one day that stopped a test for no fault at all."""
        now = int(self.time.at // 30)
        near = {two_step.code_at(secret or self.secret, step) for step in range(now - 200, now + 200)}
        return next(code for code in map("{:06d}".format, range(1_000)) if code not in near)

    def set_up(self, browser: TestClient | None = None):
        browser = browser or self.browser
        sent = {"signInName": self.sign_in_name, "startCode": self.start_code, "password": self.password}
        began = browser.post("/api/staff/start", json=sent)
        assert began.status_code == 200, began.text
        self.secret = began.json()["secret"]
        done = browser.post("/api/staff/start/finish", json={"ticket": began.json()["ticket"], "code": self.code()})
        assert done.status_code == 200, done.text
        self.back_up = done.json()["backUpCodes"]
        return done

    def first_step(self, browser: TestClient, password: str | None = None):
        sent = {"signInName": self.sign_in_name, "password": password or self.password}
        return browser.post("/api/staff/sign-in", json=sent)

    def sign_in(self, browser: TestClient, code: str | None = None):
        ticket = self.first_step(browser).json()["ticket"]
        return browser.post("/api/staff/sign-in/code", json={"ticket": ticket, "code": code or self.code()})

    def is_in(self, browser: TestClient | None = None) -> bool:
        return (browser or self.browser).get("/api/staff/me").status_code == 200


@pytest.fixture
def add_person(time):
    """Adds somebody as scripts/staff.py does. Not set up yet."""

    def add(sign_in_name: str = "nila", *roles: Role) -> Person:
        with SessionLocal() as db:
            held = [role.value for role in Role if role in (roles or (Role.OWNER,))]
            staff = Staff(name=sign_in_name.title(), sign_in_name=sign_in_name, roles=held, added_at=clock.now())
            db.add(staff)
            db.flush()
            code = make_start_code(db, staff)
            write(db, None, What.PERSON_ADDED, staff.name)
            db.commit()
        return Person(time, sign_in_name, code)

    return add


@pytest.fixture
def owner(add_person) -> Person:
    person = add_person()
    person.set_up()
    return person


# --- the families ------------------------------------------------------------------


def mark_database(holds: str | None) -> None:
    """As make_ready.py does, or as the real database will be."""
    with owner_engine.begin() as db:
        db.execute(text("delete from purpose"))
        if holds:
            db.execute(Purpose.__table__.insert().values(id=1, holds=holds, written_at=clock.now()))


class Kid:
    """A made-up child, with a phone. Everything goes through the server (T10)."""

    def __init__(self, time: Clock, sign_in_name: str, password: str) -> None:
        self.time, self.sign_in_name, self.password = time, sign_in_name, password
        self.me: dict = {}
        self.phone = self.another()

    def another(self, network: str = "203.0.113.7", device: str = "Chrome/143 Android") -> TestClient:
        """Another phone, signed in to nothing."""
        headers = {**HOME, "CF-Connecting-IP": network, "User-Agent": device}
        return TestClient(app, base_url="https://api.test", headers=headers)

    def sign_in(self, phone: TestClient | None = None, password: str | None = None):
        """What a page does: it signs in, and then says which child it is for."""
        phone = phone or self.phone
        got = phone.post(
            "/api/child/sign-in", json={"signInName": self.sign_in_name, "password": password or self.password}
        )
        if got.status_code == 200:
            self.me = got.json()
            phone.headers["X-Krama-Child"] = self.me["id"]
        return got

    def is_in(self, phone: TestClient | None = None) -> bool:
        return (phone or self.phone).get("/api/child/me").status_code == 200


@pytest.fixture
def add_family(time, monkeypatch):
    """The next made-up family, added as scripts/families.py does. Nobody is signed in."""
    mark_database("made-up")
    monkeypatch.setattr(families, "sure", lambda what: None)

    def add() -> list[Kid]:
        made: list[tuple[str, str]] = []
        monkeypatch.setattr(families, "show", made.extend)
        with SessionLocal() as db:
            families.add(db)
        return [Kid(time, name, password) for name, password in made]

    return add


@pytest.fixture
def anaya_and_kabir(add_family) -> list[Kid]:
    """A sister and a brother, each signed in on a phone."""
    both = add_family()
    for kid in both:
        assert kid.sign_in().status_code == 200
    return both


def said(response, status: int, code: str) -> str:
    """The sentence of a refusal, once it is the right one."""
    assert response.status_code == status, response.text
    error = response.json()["error"]
    assert error["code"] == code, error
    return error["message"]


# --- parents who are joining -------------------------------------------------------


def set_switch(to: str) -> None:
    with SessionLocal() as db:
        db.merge(Switch(name=SWITCH, set_to=to, changed_at=clock.now()))
        db.commit()


@pytest.fixture
def joining_open(time, monkeypatch):
    """A database of made-up families where anybody may join, and an inbox."""
    from tests.a_parent import Inbox

    mark_database("made-up")
    set_switch("everyone")
    inbox = Inbox()
    monkeypatch.setattr(mail, "send", inbox.send)
    return inbox


@pytest.fixture
def meera(joining_open, time):
    from tests.a_parent import A_Parent

    return A_Parent(joining_open, time)
