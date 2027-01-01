"""What joining keeps.

A joining is one parent halfway through. It is known by a cookie, as a child's
phone is, and what was typed is sealed with the key for contacts (app/keys.py).
It is wiped after a day, and the moment the account opens.
"""

import uuid
from datetime import datetime, timedelta

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

LASTS = timedelta(hours=24)
INVITATION_LASTS = timedelta(days=14)
NAMES_AT_MOST = 10


def new_id() -> str:
    return str(uuid.uuid4())


class Invitation(Base):
    """For one child, once. A brother or sister needs another: an exception for an
    email we know would tell a stranger which ones we know."""

    __tablename__ = "invitations"
    __table_args__ = (CheckConstraint("used_at is null or taken_back_at is null", name="one_end"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    code_mark: Mapped[str] = mapped_column(String(64), unique=True)
    # So that an Owner can tell one from another. The rest is shown once.
    ends_with: Mapped[str] = mapped_column(String(4))
    made_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    taken_back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Joining(Base):
    __tablename__ = "joinings"
    __table_args__ = (
        CheckConstraint("num_nulls(wording, buddy, said_at) in (0, 3)", name="said"),
        # A second press or the Back button still finds it, and nothing in it.
        CheckConstraint(
            "finished_at is null or num_nonnulls(typed, email_mark, confirmed_at, said_at, invitation_id) = 0",
            name="bare_once_finished",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    cookie_mark: Mapped[str] = mapped_column(String(64), unique=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    invitation_id: Mapped[str | None] = mapped_column(ForeignKey("invitations.id"))
    # Sealed: the parent's name and email, and the child's name, board and class.
    typed: Mapped[str | None] = mapped_column(Text)
    email_mark: Mapped[str | None] = mapped_column(String(64))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The parent's say. There is none without a yes to the account.
    wording: Mapped[str | None] = mapped_column(String(40))
    buddy: Mapped[bool | None]
    said_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    names_tried: Mapped[int] = mapped_column(default=0)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Code(Base):
    """Six figures in an email. One at a time for one purpose and one person, and
    only their mark is kept."""

    __tablename__ = "codes"
    __table_args__ = (
        CheckConstraint("purpose in ('joining')", name="purpose"),
        CheckConstraint("tries between 0 and 5", name="tries"),
    )

    purpose: Mapped[str] = mapped_column(String(20), primary_key=True)
    whose: Mapped[str] = mapped_column(String(36), primary_key=True)
    # The mark of the address, so a code proves only the address it went to.
    sent_to: Mapped[str] = mapped_column(String(64))
    code_mark: Mapped[str] = mapped_column(String(64))
    made_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    tries: Mapped[int] = mapped_column(SmallInteger, default=0)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Switch(Base):
    """What an Owner turns on and off. No row, or a word we don't know, is off."""

    __tablename__ = "switches"

    name: Mapped[str] = mapped_column(String(20), primary_key=True)
    set_to: Mapped[str] = mapped_column(String(20))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
