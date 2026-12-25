"""What of an error reaches the log, and what never does (D1)."""

import logging

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.log_safety import RowValueFilter, scrub_row_values, what_broke

NAME = "An" + "aya"  # Put together, so that our own line in a traceback doesn't hold it.


def logged(error):
    record = logging.LogRecord(
        "krama_home", logging.ERROR, "", 0, "Crash", (), (type(error), error, error.__traceback__)
    )
    assert RowValueFilter().filter(record)
    return logging.Formatter("%(message)s").format(record)


def raised(work):
    try:
        work()
    except Exception as error:  # noqa: BLE001 -- whatever it is, it is what the test is about
        return error
    raise AssertionError("nothing was raised")


@pytest.mark.parametrize(
    "work",
    [
        lambda: int(NAME),
        lambda: {}[NAME],
        lambda: getattr(object(), NAME),
        lambda: open(f"/{NAME}"),  # noqa: SIM115
        lambda: (_ for _ in ()).throw(ValueError("the child wrote", NAME)),
    ],
)
def test_an_errors_own_message_is_never_logged(work):
    """It can hold what a child typed. Its kind and our own lines are enough."""
    error = raised(work)
    assert NAME in str(error)
    said = logged(error)
    assert NAME not in said
    assert type(error).__name__ in said and "test_log_safety.py" in said


def test_nor_the_message_of_the_error_behind_it():
    def work():
        try:
            int(NAME)
        except ValueError as first:
            first.add_note(NAME)
            raise RuntimeError(NAME) from first

    said = logged(raised(work))
    assert NAME not in said and "ValueError" in said and "RuntimeError" in said


@pytest.mark.parametrize(
    ("sql", "kept"),
    [
        ("select cast(:v as integer)", "22P02"),
        ("insert into staff_codes values ('1', '1', left(:v, 10), 'x')", "ck_staff_codes_kind"),
        ("insert into faults (day, page) values (now(), :v)", "faults.kind"),
        ("select * from nothing where name = :v", "42P01"),
    ],
)
def test_a_database_error_names_the_rule_and_not_the_row(db, sql, kept):
    error = raised(lambda: db.execute(text(sql), {"v": NAME}))
    assert isinstance(error, DBAPIError)
    said = logged(error)
    assert kept in said and NAME not in said


def test_the_same_error_twice_over_does_not_go_round_for_ever():
    first, second = ValueError(), RuntimeError()
    first.__context__, second.__context__ = second, first
    assert what_broke(first).count("ValueError") == 1


@pytest.mark.parametrize(
    "line",
    [
        "DETAIL:  Key (name)=(Anaya) already exists.",
        "  CONTEXT: COPY children, line 1: Anaya",
        "LINE 1: select 'Anaya'",
        "Failing row contains (Anaya)",
        "[SQL: INSERT INTO answers (child, given)\nVALUES ('Anaya', '42')\nRETURNING id]",
        "[parameters: {'child': 'Anaya',\n 'given': '42'}]",
    ],
)
def test_a_line_that_someone_elses_code_logs_is_cleaned(line):
    assert scrub_row_values(f"before\n{line}\nafter") == "before\nafter"


def test_a_value_on_a_line_that_stays():
    record = logging.LogRecord("krama_home", logging.ERROR, "", 0, "failed: %s", ("Key (name)=(Anaya) exists",), None)
    assert RowValueFilter().filter(record)
    assert record.getMessage() == "failed: Key (name)=(value hidden) exists"
    broken = logging.LogRecord("krama_home", logging.ERROR, "", 0, "%d", ("x",), None)
    assert RowValueFilter().filter(broken), "a broken line is not this filter's to stop"
