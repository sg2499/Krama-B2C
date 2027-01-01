"""Makes an empty database ready for work with made-up families.

    python scripts/make_ready.py

The free database on Render is replaced every 30 days, and this fills the next
one. Today that is the tables, and the note that everything in it is made up.
The people who work here are added after it, with scripts/staff.py, the made-up
families with scripts/families.py, and the questions are loaded again from the Courses page:
they are never in this repository.

It refuses a database it can't be sure about (T4, T17): one marked "real", or
one that holds anything and has no mark at all. Running it twice is safe.
"""

import sys
from datetime import UTC, datetime
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from alembic.config import Config
from sqlalchemy import Connection, inspect, text

from alembic import command
from app.database import owner_engine
from app.purpose import MADE_UP, Purpose

# These can hold rows before anyone has used the database, and none is a family's.
# A wrong try at signing in is counted for any name, before anyone is added.
NOBODYS = {"alembic_version", "faults", "purpose", "sign_in_failures"}


class NotThisOne(Exception):
    """The database is left as it was."""


def tables_with_rows(db: Connection) -> list[str]:
    quote = db.dialect.identifier_preparer.quote
    names = [n for n in inspect(db).get_table_names() if n not in NOBODYS]
    return [n for n in names if db.scalar(text(f"select exists (select 1 from {quote(n)})"))]


def check(db: Connection) -> bool:
    """True when it is already marked as made up, False when it is empty."""
    has_mark = inspect(db).has_table(Purpose.__tablename__)
    holds = db.scalar(text("select holds from purpose")) if has_mark else None
    if holds == MADE_UP:
        return True
    if holds is not None:
        raise NotThisOne("This database holds real families. Nothing was changed.")
    full = tables_with_rows(db)
    if full:
        raise NotThisOne(
            f"This database already holds something ({', '.join(full)}) and doesn’t say what. Nothing was changed."
        )
    return False


def make_ready() -> str:
    # Asked before the tables are touched, and again after.
    with owner_engine.connect() as db:
        check(db)
    command.upgrade(Config(str(BACKEND / "alembic.ini")), "head")
    with owner_engine.begin() as db:
        # Two runs at once wait for each other.
        db.execute(text("lock table purpose in access exclusive mode"))
        if check(db):
            return "This database was ready already. It holds made-up families only."
        db.execute(Purpose.__table__.insert().values(id=1, holds=MADE_UP, written_at=datetime.now(UTC)))
    return "Ready. The tables are there, and it is marked as holding made-up families only."


if __name__ == "__main__":
    try:
        print(make_ready())
    except NotThisOne as no:
        raise SystemExit(str(no)) from None
