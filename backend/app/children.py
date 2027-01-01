"""The families: who the children are, and the phones each one is signed in on.

A sign-in is a long random number in a cookie that no script on a page can read.
The database keeps only its mark. **Who the child is always comes from there, and
never from anything the page says** (F1). The page does say which child it was
opened for. That is only compared, so a page left open for one child can never
save into another's account, or draw another's (W6).

Every write takes the child's row first, so two phones come one after another.
"""

import secrets
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from fastapi import Depends, Request, Response
from sqlalchemy import (
    CheckConstraint,
    ColumnElement,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    and_,
    delete,
    select,
    update,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import clock, keys
from app.config import settings
from app.database import Base, get_db
from app.errors import refuse
from app.front_door import CHILD_HEADER
from app.limits import counter
from app.staff import device_of

COOKIE = "__Host-kh_child"
# For a family's own phone, and not for a school's computer (S9).
UNUSED = timedelta(days=14)
AT_MOST = timedelta(days=90)
# "Last used" is written once an hour at most, not on every call.
TOUCH_EVERY = timedelta(hours=1)
# How long a sign-in that is over is still known, so its page can say why.
REMEMBERED = timedelta(days=30)

# The same as the page that asks for one (frontend/lib/join.ts).
SIGN_IN_NAME = r"[a-z][a-z0-9]*(\.[a-z0-9]+)*"
# A test child can be sent no further ahead than this.
DAYS_AHEAD_AT_MOST = 1000

SIGNED_OUT, PASSWORD = "signed out", "password"


def _id() -> str:
    return str(uuid.uuid4())


def _belongs_to_a_child() -> Mapped[str]:
    return mapped_column(ForeignKey("children.id"), primary_key=True)


class Parent(Base):
    """A contact, not a sign-in. The email is sealed, and found by its mark, with a
    key of its own (D5). A family our script made has none. The database takes only
    the kind of parent it is for (app/purpose.py)."""

    __tablename__ = "parents"
    __table_args__ = (
        UniqueConstraint("id", "is_test"),
        # One confirmed email is one parent, however many children.
        UniqueConstraint("email_mark", "is_test"),
        CheckConstraint("num_nulls(email_sealed, email_mark, confirmed_at) in (0, 3)", name="email"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    name: Mapped[str] = mapped_column(String(80))
    # The server's user of the database can't change it.
    is_test: Mapped[bool]
    email_sealed: Mapped[str | None] = mapped_column(Text)
    email_mark: Mapped[str | None] = mapped_column(String(64))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Child(Base):
    __tablename__ = "children"
    __table_args__ = (
        # A made-up child has a made-up parent, and a real one a real one.
        ForeignKeyConstraint(["parent_id", "is_test"], ["parents.id", "parents.is_test"]),
        # Only a made-up child has a clock of its own, so a week can pass in a test.
        CheckConstraint(
            f"days_ahead = 0 or (is_test and days_ahead between 1 and {DAYS_AHEAD_AT_MOST})", name="days_ahead"
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    parent_id: Mapped[str] = mapped_column(String(36), index=True)
    first_name: Mapped[str] = mapped_column(String(60))
    # Not one course: a class has several subjects, and every one is the child's.
    board: Mapped[str] = mapped_column(String(20))
    class_level: Mapped[str] = mapped_column(String(10))
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    is_test: Mapped[bool]
    days_ahead: Mapped[int] = mapped_column(default=0)


class ChildSignIn(Base):
    __tablename__ = "child_sign_ins"
    __table_args__ = (
        CheckConstraint(
            f"sign_in_name ~ '^{SIGN_IN_NAME}$' and length(sign_in_name) between 4 and 20", name="sign_in_name"
        ),
    )

    child_id: Mapped[str] = _belongs_to_a_child()
    sign_in_name: Mapped[str] = mapped_column(String(20), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ChildSession(Base):
    """One phone or computer."""

    __tablename__ = "child_sessions"
    __table_args__ = (
        CheckConstraint(f"ended_why in ('{SIGNED_OUT}', '{PASSWORD}')", name="ended_why"),
        CheckConstraint("(ended_at is null) = (ended_why is null)", name="ended"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    child_id: Mapped[str] = mapped_column(ForeignKey("children.id"), index=True)
    token_mark: Mapped[str] = mapped_column(String(64), unique=True)
    device: Mapped[str] = mapped_column(String(60))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_used_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ended_why: Mapped[str | None] = mapped_column(String(20))


class Consent(Base):
    """What a parent said yes or no to, and to which words. A line is only ever
    added, and the database keeps no child who has no yes to the account (D3).
    "declared", somebody's own word, it takes for a made-up child only."""

    __tablename__ = "consents"
    __table_args__ = (CheckConstraint("about in ('account', 'buddy')", name="about"),)

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    child_id: Mapped[str] = mapped_column(ForeignKey("children.id"), index=True)
    about: Mapped[str] = mapped_column(String(10))
    said_yes: Mapped[bool]
    # Which words they were shown, and how we know that this is an adult.
    wording: Mapped[str] = mapped_column(String(40))
    adult_by: Mapped[str] = mapped_column(String(20))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ChildChoices(Base):
    """How the child likes to work. No row until the first questions are answered."""

    __tablename__ = "child_choices"
    __table_args__ = (
        CheckConstraint("language in ('english', 'hinglish')", name="language"),
        # 0 is Sunday. Never none: a plan needs a day.
        CheckConstraint("cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]::smallint[]", name="days"),
        CheckConstraint("minutes in (10, 15, 20)", name="minutes"),
    )

    child_id: Mapped[str] = _belongs_to_a_child()
    language: Mapped[str] = mapped_column(String(10))
    # For the whole day, however many subjects there are.
    days: Mapped[list[int]] = mapped_column(ARRAY(SmallInteger))
    minutes: Mapped[int] = mapped_column(SmallInteger)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ChildCourse(Base):
    """Where school is in one subject, so that each subject keeps step with it."""

    __tablename__ = "child_courses"

    child_id: Mapped[str] = _belongs_to_a_child()
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id"), primary_key=True)
    chapter_id: Mapped[int | None] = mapped_column(ForeignKey("chapters.id"))
    test_on: Mapped[date | None] = mapped_column(Date)


def says_yes_to(db: Session, child_id: str, about: str) -> bool:
    """The last answer is the one that counts. No answer is a no."""
    last = select(Consent.said_yes).where(Consent.child_id == child_id, Consent.about == about)
    return db.scalar(last.order_by(Consent.id.desc()).limit(1)) is True


# --- the child's day --------------------------------------------------------------


def today_of(child: Child) -> date:
    """The one place that says which day it is for a child. India's day by the
    server's clock, and later for a made-up child who was sent ahead."""
    return clock.today() + timedelta(days=child.days_ahead)


# --- phones -----------------------------------------------------------------------


def live() -> ColumnElement[bool]:
    """One rule for "still signed in". By the real clock, always: sending a test
    child a month ahead doesn't sign them out."""
    now = clock.now()
    return and_(
        ChildSession.ended_at.is_(None),
        ChildSession.started_at > now - AT_MOST,
        ChildSession.last_used_at > now - UNUSED,
    )


def _give_cookie(response: Response, token: str, started_at: datetime) -> None:
    left = started_at + AT_MOST - clock.now()
    response.set_cookie(
        COOKIE, token, max_age=int(left.total_seconds()), path="/", secure=True, httponly=True, samesite="lax"
    )


def forget_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")


def _mark(token: str) -> str:
    return keys.mark("child sign-in", token)


def sign_in(db: Session, child_id: str, request: Request, response: Response) -> None:
    """The caller has proved the password and holds the sign-in's row. It commits."""
    now = clock.now()
    db.execute(
        delete(ChildSession).where(
            ChildSession.child_id == child_id, ChildSession.started_at < now - AT_MOST - REMEMBERED
        )
    )
    # Whoever was signed in on this phone before is not any more.
    before = request.cookies.get(COOKIE)
    if before:
        db.execute(
            update(ChildSession)
            .where(ChildSession.token_mark == _mark(before), live())
            .values(ended_at=now, ended_why=SIGNED_OUT)
        )
    token = secrets.token_urlsafe(32)
    db.add(
        ChildSession(
            child_id=child_id, token_mark=_mark(token), device=device_of(request), started_at=now, last_used_at=now
        )
    )
    # It stays when the browser is closed: a child comes back tomorrow.
    _give_cookie(response, token, now)


def end_session(db: Session, session: ChildSession) -> None:
    db.execute(
        update(ChildSession)
        .where(ChildSession.id == session.id, live())
        .values(ended_at=clock.now(), ended_why=SIGNED_OUT)
    )


def change_password(db: Session, sign_in_row: ChildSignIn, password_hash: str) -> int:
    """The caller holds the row, and commits. Every phone is signed out in the same
    step, and a sign-in that is halfway with the old password is refused (S7).
    Says how many phones that was."""
    now = clock.now()
    sign_in_row.password_hash, sign_in_row.changed_at = password_hash, now
    return db.execute(
        update(ChildSession)
        .where(ChildSession.child_id == sign_in_row.child_id, live())
        .values(ended_at=now, ended_why=PASSWORD)
    ).rowcount


# --- who is asking ----------------------------------------------------------------


@dataclass(frozen=True)
class Here:
    child: Child
    session: ChildSession


def from_home(request: Request) -> None:
    """A child's side answers no page but the families' own, whatever cookie came."""
    if request.headers.get("origin") != settings.families_origin:
        refuse("WRONG_ADDRESS")


def _signed_in(request: Request, response: Response, db: Session) -> Here:
    from_home(request)
    token = request.cookies.get(COOKIE)
    if not token:
        refuse("SIGNED_OUT")
    found = db.execute(
        select(ChildSession, Child)
        .join(Child, Child.id == ChildSession.child_id)
        .where(ChildSession.token_mark == _mark(token))
    ).first()
    if not found:
        refuse("SIGNED_OUT")
    session, child = found
    now = clock.now()
    if session.ended_at:
        refuse("PASSWORD_CHANGED" if session.ended_why == PASSWORD else "ENDED")
    if session.started_at <= now - AT_MOST:
        refuse("LONG_AGO")
    if session.last_used_at <= now - UNUSED:
        refuse("NOT_USED")
    wait = counter.wait("child", child.id)
    if wait:
        refuse("TOO_FAST", retry_after=wait)
    if session.last_used_at <= now - TOUCH_EVERY:
        # Only while it is still live: another phone may have ended it meanwhile.
        db.execute(update(ChildSession).where(ChildSession.id == session.id, live()).values(last_used_at=now))
        db.commit()
        # Given again, because a browser may keep one for less long than we ask.
        _give_cookie(response, token, session.started_at)
    return Here(child, session)


def who_is_here(request: Request, response: Response, db: Session = Depends(get_db)) -> Here:
    """For the one call that asks who is signed in. Every other uses current_child."""
    return _signed_in(request, response, db)


def current_child(request: Request, response: Response, db: Session = Depends(get_db)) -> Here:
    """For a route: Depends(current_child). The child is the sign-in's. What the
    page says is compared with it, and nothing is read or done if they differ."""
    here = _signed_in(request, response, db)
    if request.headers.get(CHILD_HEADER) != here.child.id:
        refuse("OTHER_CHILD")
    return here


CHILD = "child"
who_is_here.may = CHILD  # type: ignore[attr-defined]
who_is_here.asks_nothing_first = True  # type: ignore[attr-defined]
current_child.may = CHILD  # type: ignore[attr-defined]


def lock(db: Session, child_id: str) -> Child:
    """The child's row, as it is now and held until the caller commits."""
    return db.scalars(
        select(Child).where(Child.id == child_id).with_for_update().execution_options(populate_existing=True)
    ).one()


def lock_sign_in(db: Session, *which: ColumnElement[bool]) -> ChildSignIn | None:
    return db.scalar(select(ChildSignIn).where(*which).with_for_update().execution_options(populate_existing=True))
