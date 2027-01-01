"""The people who work in Krama Control: who they are, what each may do, and the
devices they are signed in on.

A sign-in is a long random number in a cookie that no script on a page can read.
The database keeps only its mark. Everything about it is read again on every
call, so a role taken away or a person switched off counts at once.
"""

import re
import secrets
import uuid
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

from fastapi import Depends, Request, Response
from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    ColumnElement,
    DateTime,
    ForeignKey,
    String,
    Text,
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
from app.purpose import MADE_UP, Purpose

COOKIE = "__Host-kh_staff"
# How long a sign-in lasts without use. While every family is made up there is
# nobody's record to leave open on a desk, so it is a working day (his yes, 31 Dec
# 2026). Beside a real family, and wherever the database doesn't say, it is short.
IDLE = timedelta(minutes=30)
IDLE_MADE_UP = timedelta(hours=12)
AT_MOST = timedelta(hours=12)
# "Last used" is written once a minute at most, not on every call.
TOUCH_EVERY = timedelta(minutes=1)
# How long a sign-in that is over is still known, so its page can say why.
REMEMBERED = timedelta(days=30)

SIGN_IN_NAME = re.compile(r"[a-z][a-z0-9.]{2,39}")


class Role(StrEnum):
    OWNER = "owner"
    MESSAGE_READER = "message reader"
    ACADEMIC_REVIEWER = "academic reviewer"


_ROLES = ", ".join(f"'{role}'" for role in Role)


def _id() -> str:
    return str(uuid.uuid4())


class Staff(Base):
    __tablename__ = "staff"
    __table_args__ = (
        CheckConstraint(f"cardinality(roles) > 0 and roles <@ array[{_ROLES}]::varchar[]", name="roles"),
        CheckConstraint("sign_in_name = lower(sign_in_name)", name="sign_in_name"),
        # Never one without the other: a password alone lets nobody in.
        CheckConstraint("(password_hash is null) = (two_step_secret is null)", name="both_steps"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    name: Mapped[str] = mapped_column(String(80))
    sign_in_name: Mapped[str] = mapped_column(String(40), unique=True)
    roles: Mapped[list[str]] = mapped_column(ARRAY(String(20)))
    # Both are empty until a start code has been used.
    password_hash: Mapped[str | None] = mapped_column(Text)
    two_step_secret: Mapped[str | None] = mapped_column(Text)
    # The half-minute of the last authenticator code used. None before it works again.
    last_step: Mapped[int | None] = mapped_column(BigInteger)
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_signed_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    switched_off_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    @property
    def roles_said(self) -> str:
        return roles_said(self.roles)


class StaffSession(Base):
    __tablename__ = "staff_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id"), index=True)
    token_mark: Mapped[str] = mapped_column(String(64), unique=True)
    device: Mapped[str] = mapped_column(String(60))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_used_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StaffCode(Base):
    """A start code or a back-up code. Each works once."""

    __tablename__ = "staff_codes"
    __table_args__ = (CheckConstraint("kind in ('start', 'back-up')", name="kind"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_id)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id"), index=True)
    kind: Mapped[str] = mapped_column(String(10))
    code_mark: Mapped[str] = mapped_column(String(64), unique=True)
    # Only a start code runs out.
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


def roles_said(roles: Iterable[str]) -> str:
    return ", ".join(role.title() for role in Role if role in roles)


# --- devices ----------------------------------------------------------------------


def idle_limit(db: Session) -> timedelta:
    """Only the exact words make it long (T17)."""
    return IDLE_MADE_UP if db.scalar(select(Purpose.holds)) == MADE_UP else IDLE


def live(idle: timedelta) -> ColumnElement[bool]:
    """One rule for "still signed in", used by the check and by the list (S13)."""
    now = clock.now()
    return and_(
        StaffSession.ended_at.is_(None),
        StaffSession.started_at > now - AT_MOST,
        StaffSession.last_used_at > now - idle,
    )


def device_of(request: Request) -> str:
    """The browser and the kind of machine, from a short list. What the browser
    says about itself is never kept: it is long, and anyone can write it."""
    said = request.headers.get("user-agent", "")

    def first(names: dict[str, str]) -> str | None:
        return next((name for sign, name in names.items() if sign in said), None)

    browser = first({"Edg": "Edge", "OPR/": "Opera", "Firefox/": "Firefox", "FxiOS": "Firefox",
                     "Chrome/": "Chrome", "CriOS": "Chrome", "Safari/": "Safari"})  # fmt: skip
    machine = first({"iPhone": "iPhone", "iPad": "iPad", "Android": "Android", "Windows": "Windows",
                     "CrOS": "Chromebook", "Mac OS": "Mac", "Linux": "Linux"})  # fmt: skip
    if browser and machine:
        return f"{browser} on {machine}"
    return browser or machine or "A browser we don’t know"


def sign_in(db: Session, staff: Staff, request: Request, response: Response) -> StaffSession:
    """The caller has proved both steps and holds the person's row. It commits."""
    now = clock.now()
    db.execute(
        delete(StaffSession).where(
            StaffSession.staff_id == staff.id, StaffSession.started_at < now - AT_MOST - REMEMBERED
        )
    )
    token = secrets.token_urlsafe(32)
    session = StaffSession(
        staff_id=staff.id,
        token_mark=keys.mark("staff sign-in", token),
        device=device_of(request),
        started_at=now,
        last_used_at=now,
    )
    db.add(session)
    staff.last_signed_in_at = now
    # No end date: it goes when the browser is closed. __Host- makes the browser
    # refuse it unless it is https and for this address alone.
    response.set_cookie(COOKIE, token, path="/", secure=True, httponly=True, samesite="lax")
    db.flush()
    return session


def end_sessions(db: Session, staff_id: str, but: str | None = None) -> int:
    """Every device this person is signed in on, but one if it is named."""
    those = [StaffSession.staff_id == staff_id, live(idle_limit(db))]
    if but:
        those.append(StaffSession.id != but)
    return db.execute(update(StaffSession).where(*those).values(ended_at=clock.now())).rowcount


def forget_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")


# --- who is asking, and may they --------------------------------------------------


@dataclass(frozen=True)
class Here:
    staff: Staff
    session: StaffSession
    idle: timedelta


def from_control(request: Request) -> None:
    """Krama's side answers no page but Krama Control's, whatever cookie came."""
    if request.headers.get("origin") != settings.control_origin:
        refuse("WRONG_ADDRESS")


def _signed_in(request: Request, db: Session) -> Here:
    from_control(request)
    token = request.cookies.get(COOKIE)
    if not token:
        refuse("SIGNED_OUT")
    found = db.execute(
        select(StaffSession, Staff)
        .join(Staff, Staff.id == StaffSession.staff_id)
        .where(StaffSession.token_mark == keys.mark("staff sign-in", token))
    ).first()
    if not found:
        refuse("SIGNED_OUT")
    session, staff = found
    now, idle = clock.now(), idle_limit(db)
    if staff.switched_off_at:
        refuse("SWITCHED_OFF")
    if session.ended_at:
        refuse("ENDED")
    if session.started_at <= now - AT_MOST:
        refuse("TWELVE_HOURS")
    if session.last_used_at <= now - idle:
        refuse("IDLE")
    return Here(staff, session, idle)


def staff_only(*roles: Role, counts_as_use: bool = True) -> Callable[..., Here]:
    """For a route: Depends(staff_only(Role.OWNER)). An Owner may do everything."""
    assert roles, "say who may"
    allowed = frozenset(roles) | {Role.OWNER}

    def check(request: Request, db: Session = Depends(get_db)) -> Here:
        here = _signed_in(request, db)
        if not allowed & set(here.staff.roles):
            refuse("NOT_YOURS")
        now = clock.now()
        if counts_as_use and here.session.last_used_at <= now - TOUCH_EVERY:
            # Only while it is still live: another tab may have ended it meanwhile.
            db.execute(
                update(StaffSession).where(StaffSession.id == here.session.id, live(here.idle)).values(last_used_at=now)
            )
            db.commit()
        return here

    check.may = allowed  # type: ignore[attr-defined]
    return check


def anyone_at_krama(counts_as_use: bool = True) -> Callable[..., Here]:
    return staff_only(*Role, counts_as_use=counts_as_use)


def lock(db: Session, staff_id: str) -> Staff | None:
    """The person's row, as it is now and held until the caller commits. Every
    change to a sign-in goes through it, so two at once come one after another."""
    return db.scalar(
        select(Staff)
        .where(Staff.id == staff_id, Staff.switched_off_at.is_(None))
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def codes_left(db: Session, staff_id: str) -> int:
    codes = db.scalars(
        select(StaffCode.id).where(
            StaffCode.staff_id == staff_id, StaffCode.kind == "back-up", StaffCode.used_at.is_(None)
        )
    )
    return len(codes.all())
