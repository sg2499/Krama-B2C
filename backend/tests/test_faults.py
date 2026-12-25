"""What is kept about a page that broke, and what never is (R8, D1)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import func, select

from app import faults
from app.database import SessionLocal
from app.faults import CONTROL_PAGES, KEPT_DAYS, KINDS_A_DAY, OTHER, PAGES, Fault, Report, clean, count

GOOD = {"page": "/skill/[skillId]", "kind": "TypeError", "build": "7f1f439", "place": "0a1b2c3d4e5f6071:1:20455"}


def kept(db):
    return [(f.page, f.kind, f.build, f.place, f.times) for f in db.scalars(select(Fault))]


def test_a_report_is_counted(home, db):
    assert [home.post("/api/faults", json=GOOD).status_code for _ in range(3)] == [204] * 3
    assert kept(db) == [(*GOOD.values(), 3)]


NAMES = [
    "Anaya",
    "/skill/anaya",
    "/today?child=anaya",
    "/today/",
    "/TODAY",
    "9876543210",
    "anaya@example.com",
    "",
    " /today",
    "/today\n",
]


@pytest.mark.parametrize("part", list(GOOD))
@pytest.mark.parametrize("value", NAMES + [None, 7, ["/today"], {"a": 1}, "x" * 5000])
def test_anything_not_on_a_list_is_kept_as_other(home, db, part, value):
    assert home.post("/api/faults", json={**GOOD, part: value}).status_code == 204
    assert kept(db) == [(*{**GOOD, part: OTHER}.values(), 1)]


def test_whatever_else_is_sent_is_not_kept(home, db):
    sent = {**GOOD, "message": "Anaya wrote 42", "child": "Anaya", "stack": "at anaya.js", "answer": "42"}
    assert home.post("/api/faults", json=sent).status_code == 204
    assert kept(db) == [(*GOOD.values(), 1)]
    columns = {c.name for c in Fault.__table__.columns}
    assert columns == {"day", "page", "kind", "build", "place", "times", "first_at", "last_at"}


@pytest.mark.parametrize(
    "place",
    [
        "9876543210987654:1:2",
        "0a1b2c3d4e5f607:1:2",
        "0a1b2c3d4e5f60711:1:2",
        "0a1b2c3d4e5f6071",
        "0A1B2C3D4E5F6071:1:2",
        "0a1b2c3d4e5f6071:1:98765432100",
        "anaya0a1b2c3d4e5f6071:1:2",
    ],
)
def test_a_place_is_a_fingerprint_and_nothing_near_one(place):
    assert clean({**GOOD, "place": place}).place == OTHER


@pytest.mark.parametrize(
    "page", ["/talk-to-someone", "/Talk-To-Someone", "/talk-to-someone?x=1", "/a/talk-to-someone/b"]
)
def test_talk_to_someone_is_never_told(home, db, page):
    """The page promises it, so a report from there leaves no trace at all."""
    assert home.post("/api/faults", json={**GOOD, "page": page}).status_code == 204
    assert kept(db) == []
    assert not any("talk" in p for p in PAGES | CONTROL_PAGES)


def test_an_empty_report_is_still_a_fault(home, db):
    home.post("/api/faults", json={})
    assert kept(db) == [(OTHER, OTHER, OTHER, OTHER, 1)]


def test_many_at_the_same_instant_are_all_counted(db):
    def one(_):
        with SessionLocal() as own:
            count(own, Report(**GOOD))

    with ThreadPoolExecutor(10) as pool:
        list(pool.map(one, range(60)))
    assert kept(db) == [(*GOOD.values(), 60)]


def test_the_day_is_indias(db):
    count(db, Report(**GOOD), datetime(2026, 12, 25, 18, 29, tzinfo=UTC))
    count(db, Report(**GOOD), datetime(2026, 12, 25, 18, 30, tzinfo=UTC))
    assert sorted(db.scalars(select(Fault.day))) == [date(2026, 12, 25), date(2026, 12, 26)]


def test_old_ones_go_by_themselves(db):
    now = datetime(2026, 12, 25, 6, 0, tzinfo=UTC)
    count(db, Report(**GOOD), now - timedelta(days=KEPT_DAYS))
    count(db, Report(**GOOD), now)
    assert db.scalar(select(func.count()).select_from(Fault)) == 2
    count(db, Report(**GOOD), now + timedelta(days=1))
    assert min(db.scalars(select(Fault.day))) == date(2026, 12, 25)


def test_a_flood_of_different_ones_cannot_fill_the_disk(db, monkeypatch):
    monkeypatch.setattr(faults, "KINDS_A_DAY", 5)
    for n in range(9):
        count(db, Report(**{**GOOD, "place": f"0a1b2c3d4e5f6071:1:{n}"}))
    count(db, Report(**{**GOOD, "place": "0a1b2c3d4e5f6071:1:0"}))
    rows = kept(db)
    assert len(rows) == 6 and (OTHER, OTHER, OTHER, OTHER, 4) in rows
    assert (*{**GOOD, "place": "0a1b2c3d4e5f6071:1:0"}.values(), 2) in rows
    assert KINDS_A_DAY >= 100
