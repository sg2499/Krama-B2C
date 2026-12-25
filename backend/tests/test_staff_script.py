"""scripts/staff.py, asked and answered as he will do it on the server."""

import os
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import pytest
from sqlalchemy import select, text

from app.control_log import ControlLog
from app.staff import Role, Staff
from scripts import make_ready
from tests.conftest import Person, said


@pytest.fixture
def ready():
    make_ready.make_ready()


def run(*args, typed=()):
    got = subprocess.run(
        [sys.executable, "scripts/staff.py", *args],
        input="\n".join(typed) + ("\n" if typed else ""),
        capture_output=True,
        text=True,
        check=False,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
    )
    assert "Traceback" not in got.stderr, got.stderr
    return got


ADD = ("Nila Sen", "nila", "1", "yes")

# The words on the page itself, so the script can't name a link that isn't there (T23).
SIGN_IN = Path(__file__).resolve().parents[2] / "frontend" / "components" / "desk" / "SignIn.tsx"
(PAGE_SAYS,) = re.findall(r'<Link href="/desk/first-time"[^>]*>([^<]+)</Link>', SIGN_IN.read_text("utf-8"))


def code_in(shown):
    return re.search(r"^ {4}((?:[2-9A-Z]{4}-){4}[2-9A-Z]{4})$", shown, re.MULTILINE).group(1)


def lines(db):
    db.rollback()
    return [
        (e.who, e.what, e.about, e.before, e.after, e.reason)
        for e in db.scalars(select(ControlLog).order_by(ControlLog.id))
    ]


def test_it_refuses_a_database_that_isnt_ready(db):
    """Or make_ready.py would refuse it afterwards as somebody's."""
    got = run("add", typed=ADD)
    assert got.returncode == 1 and "make_ready.py" in got.stderr
    assert db.scalar(text("select count(*) from staff")) == 0


def test_the_first_person_is_added_and_can_sign_in(ready, time, db):
    assert "Nobody yet" in run("list").stdout
    # The script runs by the real clock, so this one is set to it.
    time.at = datetime.now().timestamp()
    got = run("add", typed=ADD)
    assert got.returncode == 0 and "nila, with: Owner." in got.stdout and f"choose “{PAGE_SAYS}”" in got.stdout
    assert lines(db) == [("Krama’s server", "Person Added", "Nila Sen", "", "Owner", "")]
    Person(time, "nila", code_in(got.stdout)).set_up()
    assert "nila  |  Nila Sen  |  Owner  |  ready" in run("list").stdout


@pytest.mark.parametrize(
    ("typed", "why"),
    [
        ((*ADD[:3], "Yes"), "Nothing was changed."),
        ((*ADD[:3], ""), "Nothing was changed."),
        (("Nila", "nila"), "Nothing was typed"),
        (("A",), "2 to 80 letters"),
        (("Nila", "Nila"), "can’t be a sign-in name"),
        (("Nila", "as ha"), "can’t be a sign-in name"),
        (("Nila", "nila", "4"), "1, 2 and 3"),
        (("Nila", "nila", ""), "1, 2 and 3"),
    ],
)
def test_anything_but_a_plain_yes_changes_nothing(ready, db, typed, why):
    got = run("add", typed=typed)
    assert got.returncode == 1 and why in got.stderr
    assert db.scalar(text("select count(*) from staff")) == 0 and lines(db) == []


def test_two_people_cant_have_one_sign_in_name(ready, db):
    run("add", typed=ADD)
    got = run("add", typed=ADD)
    assert got.returncode == 1 and "already" in got.stderr and len(lines(db)) == 1


def test_a_new_start_code_for_a_lost_phone(ready, db, owner):
    got = run("code", "NILA", typed=("the phone was lost", "yes"))
    assert "signed out everywhere" in got.stdout
    said(owner.browser.get("/api/staff/me"), 401, "ENDED")
    assert lines(db)[-1] == ("Krama’s server", "Start Code Made", "Nila", "", "", "the phone was lost")


def test_switching_off_and_on_again(ready, db, owner):
    assert run("off", "nila", typed=("left the company", "yes")).returncode == 0
    said(owner.browser.get("/api/staff/me"), 401, "SWITCHED_OFF")
    # Ended too, not only refused: nothing comes back to life with the person.
    assert db.scalar(text("select count(*) from staff_sessions where ended_at is null")) == 0
    assert "already" in run("off", "nila", typed=("again and again", "yes")).stderr
    got = run("code", "nila", typed=("came back to us", "yes"))
    assert "switches this person back on" in got.stdout
    assert [(x[1], x[3], x[4], x[5]) for x in lines(db)[-2:]] == [
        ("Switched Off", "", "", "left the company"),
        ("Start Code Made", "Switched Off", "Switched On", "came back to us"),
    ]
    assert db.scalar(select(Staff.switched_off_at)) is None


def test_roles_are_changed_and_what_they_were_is_kept(ready, db, owner):
    got = run("roles", "nila", typed=("3, 2", "reads messages now", "yes"))
    assert "Message Reader, Academic Reviewer" in got.stdout
    assert db.scalar(select(Staff.roles)) == [Role.MESSAGE_READER.value, Role.ACADEMIC_REVIEWER.value]
    assert lines(db)[-1][3:5] == ("Owner", "Message Reader, Academic Reviewer")
    said(owner.browser.get("/api/control/people"), 403, "NOT_YOURS")
    assert "Nothing was changed" in run("roles", "nila", typed=("2 3",)).stderr


def test_a_reason_can_t_be_left_out(ready, db, owner):
    for command in ("code", "off"):
        assert "too short" in run(command, "nila", typed=("no", "yes")).stderr
    assert owner.browser.get("/api/staff/me").status_code == 200


def test_nobody_by_that_name(ready):
    for command in ("code", "roles", "off"):
        assert "Nobody has that" in run(command, "nobody").stderr
