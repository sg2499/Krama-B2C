"""What an Owner reads about Krama's own side."""

from sqlalchemy import select, text

from app.control import AT_A_TIME
from app.control_log import ControlLog, What, write
from app.staff import Role, Staff
from tests.conftest import said


def test_the_people_and_where_each_one_stands(owner, add_person, db):
    add_person("ravi", Role.MESSAGE_READER, Role.ACADEMIC_REVIEWER)
    add_person("meera", Role.MESSAGE_READER)
    db.execute(text("update staff set switched_off_at = now() where sign_in_name = 'meera'"))
    db.commit()
    people = owner.browser.get("/api/control/people").json()
    assert [(p["signInName"], p["state"], p["roles"]) for p in people] == [
        ("nila", "ready", ["owner"]),
        ("ravi", "not set up", ["message reader", "academic reviewer"]),
        ("meera", "off", ["message reader"]),
    ]
    assert people[0]["lastSignedInAt"] and people[1]["lastSignedInAt"] is None
    assert set(people[0]) == {"id", "name", "signInName", "roles", "state", "lastSignedInAt"}


def test_change_history_newest_first_and_to_the_very_first(owner, db):
    nila = db.scalar(select(Staff))
    for n in range(AT_A_TIME * 2):
        write(db, nila, What.ROLES, f"Person {n}", before="a", after="b", reason="for a test")
    db.commit()
    seen, before, pages = [], None, 0
    while True:
        page = owner.browser.get("/api/control/history", params={"before": before} if before else {}).json()
        seen += page["lines"]
        pages += 1
        if not page["more"]:
            break
        before = page["lines"][-1]["id"]
    assert pages == 3 and len(seen) == AT_A_TIME * 2 + 2
    assert [e["about"] for e in seen[:2]] == [f"Person {AT_A_TIME * 2 - 1}", f"Person {AT_A_TIME * 2 - 2}"]
    assert (seen[0]["who"], seen[0]["roles"], seen[0]["before"], seen[0]["after"]) == ("Nila", "Owner", "a", "b")
    assert seen[-1]["what"] == "Person Added" and seen[-1]["who"] == "Krama’s server"
    said(owner.browser.get("/api/control/history", params={"before": "x"}), 422, "NOT_READ")


def test_a_line_keeps_the_name_and_roles_of_that_day(owner, db):
    db.execute(text("update staff set name = 'Nila Sen', roles = '{message reader}'"))
    db.commit()
    line = db.scalars(select(ControlLog).where(ControlLog.what == What.SET_UP.value)).one()
    assert (line.who, line.roles) == ("Nila", "Owner")


def test_a_change_that_isnt_saved_leaves_no_line(db, owner):
    write(db, db.scalar(select(Staff)), What.ROLES, "x")
    db.rollback()
    assert db.scalar(select(ControlLog).where(ControlLog.about == "x")) is None


def test_pages_that_broke(owner):
    report = {"page": "/desk/history", "kind": "TypeError", "build": "83b0daf", "place": "0f1e2d3c4b5a6978:1:22"}
    for _ in range(3):
        assert owner.browser.post("/api/faults", json=report).status_code == 204
    [fault] = owner.browser.get("/api/control/faults").json()
    assert fault.pop("day") and fault == {**report, "times": 3}
