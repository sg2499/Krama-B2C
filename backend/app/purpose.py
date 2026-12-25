"""What this database is for. One row, written once by scripts/make_ready.py.

A script that fills or empties a database asks here first, and only the exact
words "made-up" let it go on (T4, T17). No row, or any other word, is a no.
"""

from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

MADE_UP = "made-up"
REAL = "real"


class Purpose(Base):
    __tablename__ = "purpose"
    __table_args__ = (
        CheckConstraint("id = 1", name="one_row"),
        CheckConstraint(f"holds in ('{MADE_UP}', '{REAL}')", name="holds"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    holds: Mapped[str] = mapped_column(String(10))
    written_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
