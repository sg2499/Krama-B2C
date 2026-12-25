"""Who may call, how often and how much, and how a refusal reads."""

import logging
import re

import pytest
from fastapi import Depends
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import TimeoutError as NoConnectionFree
from sqlalchemy.orm import Session

from app import front_door, limits
from app.config import settings
from app.database import engine, get_db, owner_engine
from app.main import app
from tests.conftest import CONTROL, FAMILIES, HOME

REFERENCE = re.compile(r"^KH-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$")


@pytest.fixture
def break_with():
    """A route that fails in the way a test asks for. It is gone afterwards."""
    before = list(app.router.routes)

    def add(work, method="POST"):
        app.add_api_route("/api/broken", work, methods=[method])

    yield add
    app.router.routes[:] = before


def the_error(response, status, code):
    assert response.status_code == status, response.text
    error = response.json()["error"]
    assert error["code"] == code
    assert REFERENCE.match(error["reference"])
    assert response.headers["x-request-id"] == error["reference"]
    return error


def readable(response):
    """The browser gives a page the answer only with this on it."""
    assert response.headers["access-control-allow-origin"] == FAMILIES
    assert response.headers["access-control-allow-credentials"] == "true"


def test_health_answers_anyone_and_touches_the_database(anyone, monkeypatch):
    assert anyone.get("/api/health").json() == {"status": "ok", "build": settings.build}
    assert anyone.head("/api/health").status_code == 200

    def gone():
        raise NoConnectionFree()

    app.dependency_overrides[get_db] = gone
    try:
        the_error(anyone.get("/api/health"), 503, "BUSY")
    finally:
        app.dependency_overrides.clear()


def test_health_is_never_told_to_slow_down(anyone):
    for _ in range(limits.LIMITS["everything"].times + 5):
        assert anyone.get("/api/health").status_code == 200


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"X-Krama-Home": "1"},
        {"Origin": FAMILIES},
        {"Origin": FAMILIES, "X-Krama-Home": "0"},
        {"Origin": "https://evil.example", "X-Krama-Home": "1"},
        {"Origin": "null", "X-Krama-Home": "1"},
        {"Origin": FAMILIES + ".evil.example", "X-Krama-Home": "1"},
        {"Origin": FAMILIES.replace("https", "http"), "X-Krama-Home": "1"},
        {"Origin": FAMILIES + ":8443", "X-Krama-Home": "1"},
        # The same main address is not enough: another product lives there too.
        {"Origin": "https://krama.example", "X-Krama-Home": "1"},
        {"Origin": "https://krama-home.vercel.app", "X-Krama-Home": "1"},
    ],
)
def test_only_our_two_addresses_and_only_with_our_header(anyone, headers):
    for method, path in [("POST", "/api/faults"), ("GET", "/api/nothing"), ("POST", "/api/health"), ("GET", "/")]:
        the_error(anyone.request(method, path, headers=headers, json={}), 403, "WRONG_ADDRESS")


def test_every_route_but_health_is_behind_the_gate(anyone):
    """Read from the app itself, so a new route can't be forgotten (F4)."""
    paths = [(m, r.path) for r in iter_route_contexts(app.routes) for m in r.methods]
    assert ("POST", "/api/faults") in paths
    behind = [(m, p) for m, p in paths if (m, p) not in front_door.OPEN]
    assert {("GET", "/api/health"), ("HEAD", "/api/health")} == set(paths) - set(behind)
    assert len(behind) > 10
    for method, path in behind:
        assert anyone.request(method, path, json={}).status_code == 403, path


def ask_first(client, origin, header="x-krama-home,content-type"):
    asked = {"Origin": origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": header}
    return client.options("/api/faults", headers=asked)


def test_the_browsers_question_before_a_call_is_answered(anyone):
    for origin in (FAMILIES, CONTROL):
        yes = ask_first(anyone, origin)
        assert yes.status_code == 200
        assert yes.headers["access-control-allow-origin"] == origin
        assert "x-krama-home" in yes.headers["access-control-allow-headers"].lower()
    for other in ("https://evil.example", "https://krama-home.vercel.app"):
        no = ask_first(anyone, other)
        assert no.status_code == 400 and "access-control-allow-origin" not in no.headers


def test_a_page_can_read_every_refusal(home, anyone, break_with):
    def crash():
        raise ValueError("a bug")

    def busy():
        raise NoConnectionFree()

    readable(home.post("/api/faults", json={}))
    missing = home.get("/api/nothing")
    the_error(missing, 404, "NOT_FOUND"), readable(missing)
    verb = home.get("/api/faults")
    the_error(verb, 405, "NOT_ALLOWED_HERE"), readable(verb)
    unread = home.post("/api/faults", content=b"not json")
    the_error(unread, 422, "NOT_READ"), readable(unread)
    refused = anyone.post("/api/faults", json={}, headers={"Origin": FAMILIES})
    the_error(refused, 403, "WRONG_ADDRESS"), readable(refused)
    big = home.post("/api/faults", content=b"x" * (front_door.BODY_LIMIT + 1))
    the_error(big, 413, "TOO_BIG"), readable(big)
    break_with(crash)
    broken = home.post("/api/broken")
    the_error(broken, 500, "BROKEN"), readable(broken)
    assert "a bug" not in broken.text
    break_with(busy, "GET")
    full = home.get("/api/broken")
    the_error(full, 503, "BUSY"), readable(full)
    for _ in range(limits.LIMITS["faults"].times + 1):
        fast = home.post("/api/faults", json={})
    the_error(fast, 429, "TOO_FAST"), readable(fast)


def test_the_safety_headers_are_on_every_answer(home, anyone):
    for response in (anyone.get("/api/health"), anyone.get("/"), home.get("/api/nothing"), ask_first(anyone, FAMILIES)):
        for name, value in front_door.SECURITY_HEADERS.items():
            assert response.headers[name] == value


def test_what_was_sent_is_never_sent_back(home):
    said = home.post("/api/faults", json=["anaya@example.com", "MySecretPassw0rd!"])
    the_error(said, 422, "NOT_READ")
    assert "anaya" not in said.text and "Passw0rd" not in said.text


def test_a_long_body_is_stopped_whatever_it_says_about_itself(home):
    def pieces():
        for _ in range(20):
            yield b"x" * 8192

    the_error(home.post("/api/faults", content=pieces()), 413, "TOO_BIG")
    the_error(home.post("/api/faults", content=pieces(), headers={"Content-Length": "10"}), 413, "TOO_BIG")


def test_a_reference_sent_to_us_is_not_used(home):
    assert "forged" not in home.get("/api/nothing", headers={"X-Request-ID": "forged"}).headers["x-request-id"]


def test_the_log_of_a_database_error_holds_no_row(home, break_with, caplog):
    """On a real Postgres error, message and traceback both (D1, A-038)."""

    # Not written out where it fails: a traceback shows our own lines as they are.
    row = {"email": "anaya@example.com", "note": "my secret answer"}

    def twice(db: Session = Depends(get_db)):
        db.execute(text("create temporary table person (email text unique, note text)"))
        for _ in range(2):
            db.execute(
                text("insert into person values (:email, :note)"),
                row,
            )

    break_with(twice)
    with caplog.at_level(logging.INFO):
        the_error(home.post("/api/broken"), 500, "BROKEN")
    said = "\n".join(logging.Formatter("%(message)s").format(r) for r in caplog.records)
    assert "person_email_key" in said and "in twice" in said, "the rule and our own line must stay"
    assert "anaya" not in said and "secret answer" not in said


def test_the_log_names_the_route_and_not_the_address(home, break_with, caplog):
    def crash(name: str):
        raise ValueError("a bug")

    app.add_api_route("/api/children/{name}", crash, methods=["GET"])
    break_with(crash)  # so that the fixture takes both away
    home.get("/api/children/anaya")
    said = "\n".join(r.getMessage() for r in caplog.records if r.name == "krama_home")
    assert "/api/children/{name}" in said and "anaya" not in said


def test_a_database_that_is_not_there_is_busy_and_not_broken(home, break_with, caplog):
    def cut_off(db: Session = Depends(get_db)):
        with owner_engine.connect() as owner:
            owner.execute(
                text("select pg_terminate_backend(:pid)"), {"pid": db.scalar(text("select pg_backend_pid()"))}
            )
        db.execute(text("select 1"))

    break_with(cut_off)
    the_error(home.post("/api/broken"), 503, "BUSY")
    engine.dispose()


def test_staff_and_families_read_their_own_words(home, anyone):
    family = home.get("/api/nothing").json()["error"]["message"]
    staff = anyone.get("/api/nothing", headers={**HOME, "Origin": CONTROL}).json()["error"]["message"]
    assert "Krama Control" in staff and "Krama Control" not in family


def test_a_crash_after_the_answer_began_is_not_answered_twice(break_with):
    from fastapi.responses import StreamingResponse

    def half():
        def words():
            yield b"half"
            raise ValueError("a bug")

        return StreamingResponse(words())

    break_with(half, "GET")
    with TestClient(app, base_url="https://api.test", headers=HOME) as client, pytest.raises(ValueError):
        client.get("/api/broken")
