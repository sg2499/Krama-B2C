"""The migrations, and the script that makes an empty database ready."""

import os
import subprocess
import sys

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import inspect, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError, ProgrammingError

from alembic import command
from app.config import settings
from app.control_log import ControlLog, What, write
from app.database import APP_ROLE, Base, engine, owner_engine
from scripts import make_ready
from tests.conftest import ALEMBIC, DESK, empty_database


@pytest.fixture
def from_nothing():
    empty_database()
    yield
    empty_database()
    command.upgrade(ALEMBIC, "head")


def tables():
    with owner_engine.connect() as db:
        return set(inspect(db).get_table_names())


def run(sql, **values):
    with owner_engine.begin() as db:
        said = db.execute(text(sql), values)
        # Read before the connection goes: the owner's is never kept.
        return said.freeze()() if said.returns_rows else None


def test_up_down_and_up_again(from_nothing):
    command.upgrade(ALEMBIC, "head")
    first = tables()
    assert first == set(Base.metadata.tables) | {"alembic_version"}
    command.downgrade(ALEMBIC, "base")
    assert tables() == {"alembic_version"}
    command.upgrade(ALEMBIC, "head")
    assert tables() == first


def test_each_step_can_be_taken_back(from_nothing):
    steps = [s.revision for s in reversed(list(ScriptDirectory.from_config(ALEMBIC).walk_revisions()))]
    for step in steps:
        command.upgrade(ALEMBIC, step)
        command.downgrade(ALEMBIC, "-1")
        command.upgrade(ALEMBIC, step)


def test_the_sign_off_step_keeps_the_rows_it_finds(from_nothing):
    command.upgrade(ALEMBIC, "0003")
    run("insert into courses (board, class_level, subject, name) values ('ICSE', '3', 'M', 'A')")
    run("insert into chapters (course_id, code, number, title) values (1, 'CH01', 1, 'A')")
    run("insert into skills (chapter_id, code, number, title) values (1, 'S01', 1, 'A')")
    run("insert into questions (code, skill_id) select 'Q' || n, 1 from generate_series(1, 3) n")
    run(
        "insert into question_versions (question_id, number, content, content_mark) "
        "select id, n, '{}', 'x' from questions, generate_series(1, 2) n"
    )
    run(
        "insert into withdrawals (question_id, source, why, at, back_at) values "
        "(1, 'Curriculum Studio', 'a', now(), null), (2, 'Krama', 'b', now(), null), (3, 'Krama', 'c', now(), now())"
    )
    command.upgrade(ALEMBIC, "head")
    found = run("select question_id, why, taken_by, back_by, back_version_id from withdrawals order by 1").all()
    newest = run("select max(id) from question_versions where question_id = 3").scalar()
    assert found == [
        (1, "a", None, None, None),
        (2, "b", "Not Known", None, None),
        (3, "c", "Not Known", "Not Known", newest),
    ]
    assert run("select in_file from skills").all() == [(True,)]
    assert run("select opened_at from chapters").all() == [(None,)]
    command.downgrade(ALEMBIC, "0003")
    assert run(f"select has_table_privilege('{APP_ROLE}', 'withdrawals', 'UPDATE')").scalar()
    assert run("select count(*) from withdrawals").scalar() == 3
    command.upgrade(ALEMBIC, "head")


def test_the_step_for_families_leaves_everything_else_as_it_was(from_nothing):
    command.upgrade(ALEMBIC, "0004")
    run("insert into staff (id, name, sign_in_name, roles, added_at) values ('s', 'Nila', 'nila', '{owner}', now())")
    command.upgrade(ALEMBIC, "0005")
    with owner_engine.begin() as db:
        db.execute(text("insert into parents values ('p', 'Meera', true)"))
        db.execute(text("insert into children values ('c', 'p', 'Anaya', 'CBSE', '5', now(), true, 0)"))
        db.execute(
            text(
                "insert into consents (child_id, about, said_yes, wording, adult_by, at) "
                "values ('c', 'account', true, 'w', 'declared', now())"
            )
        )
    command.downgrade(ALEMBIC, "0004")
    assert "children" not in tables() and run("select name from staff").scalar() == "Nila"
    assert run("select count(*) from pg_proc where proname = 'child_has_a_yes'").scalar() == 0
    command.upgrade(ALEMBIC, "head")


def test_the_step_for_joining_keeps_the_families_it_finds(from_nothing):
    command.upgrade(ALEMBIC, "0005")
    run("insert into purpose values (1, 'made-up', now())")
    with owner_engine.begin() as db:
        db.execute(text("insert into parents values ('p', 'Meera', true), ('q', 'Farhan', true)"))
        db.execute(text("insert into children values ('c', 'p', 'Anaya', 'CBSE', '5', now(), true, 0)"))
        db.execute(
            text(
                "insert into consents (child_id, about, said_yes, wording, adult_by, at) "
                "values ('c', 'account', true, 'w', 'declared', now())"
            )
        )
    command.upgrade(ALEMBIC, "0006")
    # Two parents with no email are two parents.
    assert run("select id, name, email_mark from parents order by 1").all() == [
        ("p", "Meera", None),
        ("q", "Farhan", None),
    ]
    command.downgrade(ALEMBIC, "0005")
    assert run("select count(*) from consents").scalar() == 1 and "joinings" not in tables()
    gone = "select count(*) from pg_proc where proname in ('parent_belongs_here', 'adult_was_checked')"
    assert run(gone).scalar() == 0
    run("insert into parents values ('r', 'Lakshmi', true)")
    command.upgrade(ALEMBIC, "head")


def test_the_migrations_make_what_the_code_expects():
    with owner_engine.connect() as db:
        assert compare_metadata(MigrationContext.configure(db, opts={"compare_type": True}), Base.metadata) == []


def test_an_empty_database_is_made_ready_once(from_nothing):
    assert "Ready." in make_ready.make_ready()
    assert run("select id, holds from purpose").all() == [(1, "made-up")]
    assert "already" in make_ready.make_ready()
    assert run("select count(*) from purpose").scalar() == 1


def test_a_wrong_sign_in_before_it_doesnt_lock_him_out(from_nothing, anyone):
    """The tables are made by the deploy, and the sign-in page is there at once."""
    command.upgrade(ALEMBIC, "head")
    tried = anyone.post("/api/staff/sign-in", json={"signInName": "nobody", "password": "x"}, headers=DESK)
    assert tried.status_code == 400 and run("select count(*) from sign_in_failures").scalar() == 1
    assert "Ready." in make_ready.make_ready()


def test_it_refuses_a_database_of_real_families(from_nothing):
    make_ready.make_ready()
    run("update purpose set holds = 'real'")
    with pytest.raises(make_ready.NotThisOne, match="real families"):
        make_ready.make_ready()
    assert run("select holds from purpose").scalar() == "real"


def test_it_refuses_one_that_holds_something_and_does_not_say_what(from_nothing):
    """Before the tables are touched: this could be anybody's database."""
    run("create table children (name text)")
    run("insert into children values ('Anaya')")
    with pytest.raises(make_ready.NotThisOne, match="children") as said:
        make_ready.make_ready()
    assert "Anaya" not in str(said.value)
    assert tables() == {"children"}


def test_the_server_never_marks_its_own_database(from_nothing):
    """A mark that writes itself would call every database made up."""
    command.upgrade(ALEMBIC, "head")
    assert run("select count(*) from purpose").scalar() == 0


@pytest.mark.parametrize(("id", "holds"), [(1, "anything"), (2, "made-up")])
def test_the_mark_can_only_be_one_of_two_words_in_one_row(id, holds):
    with pytest.raises(IntegrityError):
        run("insert into purpose values (:id, :holds, now())", id=id, holds=holds)


def test_it_runs_as_he_will_run_it(from_nothing):
    said = subprocess.run([sys.executable, "scripts/make_ready.py"], capture_output=True, text=True, check=False)
    assert said.returncode == 0 and "Ready." in said.stdout, said.stderr
    run("update purpose set holds = 'real'")
    said = subprocess.run([sys.executable, "scripts/make_ready.py"], capture_output=True, text=True, check=False)
    assert said.returncode == 1 and said.stderr.strip() == "This database holds real families. Nothing was changed."


def test_a_slow_question_is_stopped():
    with engine.connect() as db:
        assert db.scalar(text("show statement_timeout")) == "15s"
        assert db.scalar(text("show timezone")) == "UTC"


# --- what the server's own user of the database may do ----------------------------

# Listed table by table: a new table that isn't here fails the test below, and so
# does a right nobody asked for (T11).
RIGHTS = {
    "alembic_version": "",
    "child_choices": "DELETE INSERT SELECT UPDATE",
    "child_courses": "DELETE INSERT SELECT UPDATE",
    "child_sessions": "DELETE INSERT SELECT",
    "child_sign_ins": "INSERT SELECT",
    "children": "INSERT SELECT",
    "codes": "DELETE INSERT SELECT UPDATE",
    "chapters": "INSERT SELECT UPDATE",
    "consents": "INSERT SELECT",
    "control_log": "INSERT SELECT",
    "courses": "INSERT SELECT UPDATE",
    "faults": "DELETE INSERT SELECT UPDATE",
    "invitations": "INSERT SELECT",
    "joinings": "DELETE INSERT SELECT UPDATE",
    "loads": "DELETE INSERT SELECT UPDATE",
    "outbox": "DELETE INSERT SELECT UPDATE",
    "parents": "INSERT SELECT",
    "placements": "DELETE INSERT SELECT",
    "purpose": "SELECT",
    "question_versions": "INSERT SELECT",
    "questions": "INSERT SELECT UPDATE",
    "sign_in_failures": "DELETE INSERT SELECT UPDATE",
    "sign_off_items": "INSERT SELECT",
    "sign_offs": "INSERT SELECT",
    "skill_links": "DELETE INSERT SELECT",
    "skill_reads": "INSERT SELECT",
    "skills": "INSERT SELECT UPDATE",
    "staff": "INSERT SELECT UPDATE",
    "staff_codes": "DELETE INSERT SELECT UPDATE",
    "staff_sessions": "DELETE INSERT SELECT UPDATE",
    "switches": "INSERT SELECT UPDATE",
    "withdrawals": "INSERT SELECT",
}
# A right to a few columns only. It doesn't show above, so it is looked for by itself.
MAY_FILL_IN = {("withdrawals", column) for column in ("back_at", "back_by", "back_why", "back_version_id")} | {
    ("children", "days_ahead"),
    ("child_sign_ins", "password_hash"),
    ("child_sign_ins", "changed_at"),
    ("child_sessions", "last_used_at"),
    ("child_sessions", "ended_at"),
    ("child_sessions", "ended_why"),
    ("invitations", "used_at"),
    ("invitations", "taken_back_at"),
}


def test_the_server_works_as_the_weaker_user_with_only_these_rights():
    with engine.connect() as db:
        assert db.scalar(text("select current_user")) == APP_ROLE
        role = db.execute(
            text("select rolsuper, rolcanlogin, rolcreaterole from pg_roles where rolname = current_user")
        )
        assert role.one() == (False, False, False)
        asked = ("SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER", "MAINTAIN")
        has = {
            table: " ".join(
                sorted(r for r in asked if db.scalar(text("select has_table_privilege(:t, :r)"), {"t": table, "r": r}))
            )
            for table in tables()
        }
        assert has == RIGHTS
        columns = db.execute(
            text("select table_name, column_name from information_schema.columns where table_schema = 'public'")
        ).all()
        whole = {table for table, rights in RIGHTS.items() if "UPDATE" in rights}
        fills_in = {
            (table, column)
            for table, column in columns
            if table not in whole
            and db.scalar(text("select has_column_privilege(:t, :c, 'UPDATE')"), {"t": table, "c": column})
        }
        assert fills_in == MAY_FILL_IN
        assert not db.scalar(text("select has_schema_privilege('public', 'CREATE')"))


@pytest.mark.parametrize(
    "sql",
    [
        "update control_log set reason = 'x'",
        "delete from control_log",
        "truncate control_log",
        "drop table control_log",
        "alter table control_log add column x int",
        "alter table control_log disable trigger all",
        "delete from staff",
        "update purpose set holds = 'real'",
        "create table mine (x int)",
    ],
)
def test_a_line_of_change_history_cant_be_changed_or_taken_out(db, sql):
    write(db, None, What.PERSON_ADDED, "Somebody", reason="as it was")
    db.commit()
    with pytest.raises(ProgrammingError, match="permission denied|must be owner"):
        db.execute(text(sql))
    db.rollback()
    assert [(e.about, e.reason) for e in db.scalars(select(ControlLog))] == [("Somebody", "as it was")]


def test_a_line_cant_choose_its_own_place(db):
    """A number that could be picked could be put between two others."""
    with pytest.raises(ProgrammingError, match="non-DEFAULT value"):
        db.execute(
            text(
                "insert into control_log (id, at, who, roles, what, about, before, after, reason) "
                "values (1, now(), '', '', '', '', '', '', '')"
            )
        )


def test_an_owner_who_is_no_superuser_can_do_all_this():
    """The tests are run by one, and Render's owner is not. Everything here is
    done by an owner like Render's: it may make roles and nothing more."""
    where = make_url(settings.database_url)
    with owner_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as db:
        db.execute(text("drop database if exists krama_home_owner_test"))
        db.execute(text("drop role if exists krama_home_owner_test"))
        db.execute(text("create role krama_home_owner_test login createrole password 'only-here'"))
        # The role is there already, made by somebody else, on this Postgres. On
        # Render each database has a Postgres of its own.
        db.execute(text(f"grant {APP_ROLE} to krama_home_owner_test with admin true"))
        db.execute(text("create database krama_home_owner_test owner krama_home_owner_test"))
    try:
        theirs = where.set(
            username="krama_home_owner_test", password="only-here", database="krama_home_owner_test"
        ).render_as_string(hide_password=False)
        env = {**os.environ, "DATABASE_URL": theirs}
        for order in (["scripts/make_ready.py"], ["-m", "alembic", "downgrade", "base"], ["scripts/make_ready.py"]):
            said = subprocess.run([sys.executable, *order], capture_output=True, text=True, check=False, env=env)
            assert said.returncode == 0, said.stderr
        look = (
            "from app.database import SessionLocal\nfrom app.control_log import *\nfrom sqlalchemy import text\n"
            "db = SessionLocal(); write(db, None, What.ROLES, 'x'); db.commit()\n"
            "print(db.scalar(text('select current_user')))\n"
            "db.execute(text('delete from control_log'))"
        )
        said = subprocess.run([sys.executable, "-c", look], capture_output=True, text=True, check=False, env=env)
        assert said.stdout.strip() == APP_ROLE and "permission denied for table control_log" in said.stderr
    finally:
        with owner_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as db:
            db.execute(text("drop database krama_home_owner_test with (force)"))
            db.execute(text("drop role krama_home_owner_test"))
