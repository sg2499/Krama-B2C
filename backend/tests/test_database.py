"""The migrations, and the script that makes an empty database ready."""

import subprocess
import sys

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from alembic import command
from app.database import Base, engine
from scripts import make_ready
from tests.conftest import ALEMBIC, empty_database


@pytest.fixture
def from_nothing():
    empty_database()
    yield
    empty_database()
    command.upgrade(ALEMBIC, "head")


def tables():
    with engine.connect() as db:
        return set(inspect(db).get_table_names())


def run(sql, **values):
    with engine.begin() as db:
        return db.execute(text(sql), values)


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


def test_the_migrations_make_what_the_code_expects():
    with engine.connect() as db:
        assert compare_metadata(MigrationContext.configure(db, opts={"compare_type": True}), Base.metadata) == []


def test_an_empty_database_is_made_ready_once(from_nothing):
    assert "Ready." in make_ready.make_ready()
    assert run("select id, holds from purpose").all() == [(1, "made-up")]
    assert "already" in make_ready.make_ready()
    assert run("select count(*) from purpose").scalar() == 1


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
