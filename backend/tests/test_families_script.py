"""scripts/families.py, asked and answered as he will do it on the server."""

import os
import re
import subprocess
import sys
from itertools import product

import pytest
from sqlalchemy import func, select, text

from app.children import Child, ChildSignIn, Consent, Parent
from app.control_log import ControlLog
from app.database import owner_engine
from scripts.families import FAMILIES, WORDS
from tests.conftest import HOME, mark_database


def run(*args, typed=()):
    got = subprocess.run(
        [sys.executable, "scripts/families.py", *args],
        input="\n".join(typed) + ("\n" if typed else ""),
        capture_output=True,
        text=True,
        check=False,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
    )
    assert "Traceback" not in got.stderr, got.stderr
    return got


def shown(got):
    return dict(re.findall(r"^ {4}(\S+) +(\w+ \w+ \w+)$", got.stdout, re.MULTILINE))


def nothing_here(db):
    db.rollback()
    return not any(db.scalar(select(func.count()).select_from(t)) for t in (Parent, Child, Consent, ControlLog))


@pytest.mark.parametrize("holds", ["real", None])
def test_it_works_only_where_every_family_is_made_up(holds, db):
    mark_database(holds)
    for asked in (["list"], ["add"], ["password", "anaya.r"]):
        got = run(*asked, typed=["yes"])
        assert got.returncode == 1 and "made-up" in got.stderr
    assert nothing_here(db)


def test_a_family_is_added_only_after_a_yes(db):
    mark_database("made-up")
    for typed in ([], ["no"], ["y"]):
        got = run("add", typed=typed)
        assert got.returncode == 1 and "Nothing was changed" in got.stderr and not shown(got)
    assert nothing_here(db)


def test_a_made_up_family_can_sign_in_with_what_was_shown(db, home):
    mark_database("made-up")
    got = run("add", typed=["yes"])
    assert got.returncode == 0, got.stderr
    assert "Meera, with Anaya (anaya.r) and Kabir (kabir.r), CBSE Class 5" in got.stdout
    assert f"They sign in at {HOME['Origin']}" in got.stdout
    signs_in = shown(got)
    assert set(signs_in) == {"anaya.r", "kabir.r"}
    for name, password in signs_in.items():
        assert home.post("/api/child/sign-in", json={"signInName": name, "password": password}).status_code == 200
    children = db.scalars(select(Child)).all()
    assert len({c.parent_id for c in children}) == 1 and all(c.is_test for c in children)
    said = db.execute(select(Consent.about, Consent.said_yes, Consent.adult_by)).all()
    assert sorted(said) == [("account", True, "declared")] * 2 + [("buddy", True, "declared")] * 2
    # Written down, and no password with it.
    lines = [(e.who, e.what, e.about, e.after) for e in db.scalars(select(ControlLog))]
    assert lines == [("Krama’s server", "Test Family Made", "Meera’s Family", "anaya.r, kabir.r")]


def test_each_time_the_next_family_until_all_are_there(db):
    mark_database("made-up")
    for _ in FAMILIES:
        assert run("add", typed=["yes"]).returncode == 0
    got = run("add", typed=["yes"])
    assert got.returncode == 1 and "here already" in got.stderr
    assert db.scalar(select(func.count()).select_from(Parent)) == len(FAMILIES)
    listed = run("list").stdout
    assert all(name in listed for _, children in FAMILIES for _, name in children)
    db.execute(text("update children set days_ahead = 7"))
    db.commit()
    assert "7 days ahead" in run("list").stdout


def test_a_new_password_ends_the_old_one(home):
    mark_database("made-up")
    old = shown(run("add", typed=["yes"]))["anaya.r"]
    home.post("/api/child/sign-in", json={"signInName": "anaya.r", "password": old})
    assert run("password", "nobody.here", typed=["yes"]).returncode == 1
    assert run("password", "anaya.r", typed=["no"]).returncode == 1
    assert home.get("/api/child/me").status_code == 200
    got = run("password", " Anaya.R ", typed=["yes"])
    assert got.returncode == 0, got.stderr
    assert home.get("/api/child/me").json()["error"]["code"] == "PASSWORD_CHANGED"
    assert home.post("/api/child/sign-in", json={"signInName": "anaya.r", "password": old}).status_code == 400
    new = shown(got)["anaya.r"]
    assert home.post("/api/child/sign-in", json={"signInName": "anaya.r", "password": new}).status_code == 200


def test_a_child_who_isnt_made_up_is_never_touched(db):
    """Nothing can make one in a database of made-up families, so here the mark is
    changed after."""
    mark_database("real")
    with owner_engine.begin() as owner:
        owner.execute(text("insert into parents (id, name, is_test) values ('p', 'Meera', false)"))
        owner.execute(text("insert into children values ('c', 'p', 'Anaya', 'CBSE', '5', now(), false, 0)"))
        owner.execute(
            text(
                "insert into consents (child_id, about, said_yes, wording, adult_by, at) "
                "values ('c', 'account', true, 'w', 'x', now())"
            )
        )
        owner.execute(text("insert into child_sign_ins values ('c', 'somebody', 'kept', now())"))
    mark_database("made-up")
    got = run("password", "somebody", typed=["yes"])
    assert got.returncode == 1 and "No made-up child" in got.stderr
    assert "somebody" not in run("list").stdout
    assert db.scalar(select(ChildSignIn.password_hash)) == "kept"


def test_nobody_types_a_password_into_a_command():
    assert "unrecognized arguments" in run("password", "anaya.r", "my new password").stderr


def test_the_words_are_easy_to_read_out_and_none_is_a_name_here():
    names = {first.lower() for _, children in FAMILIES for first, _ in children} | {p.lower() for p, _ in FAMILIES}
    assert len(set(WORDS)) == len(WORDS) >= 128 and not names & set(WORDS)
    assert all(re.fullmatch(r"[a-z]{4,9}", word) for word in WORDS)


def test_every_name_in_the_script_fits_the_database(db):
    names = [name for _, children in FAMILIES for _, name in children]
    assert len(set(names)) == len(names)
    for name, shape in product(names, (r"[a-z][a-z0-9]*(\.[a-z0-9]+)*",)):
        assert re.fullmatch(shape, name) and 4 <= len(name) <= 20
    assert db.scalar(select(func.count()).select_from(ChildSignIn)) == 0
