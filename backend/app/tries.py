"""Wrong tries at a secret, counted in the database (S3, S5, S14).

A try is counted and saved before it is looked at. Ten sent at the same instant
are therefore ten, and no more than the limit are ever looked at. A right one
gives its own count back. A name nobody has is counted like any other, so being
told to wait says nothing about which names are real.
"""

import math
from datetime import datetime, timedelta

from sqlalchemy import DateTime, Integer, String, case, delete, or_, select, tuple_, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import clock, keys
from app.database import Base
from app.limits import TRIES

EVERYWHERE = "everywhere"
_KEPT = timedelta(days=1)


class SignInFailure(Base):
    __tablename__ = "sign_in_failures"

    kind: Mapped[str] = mapped_column(String(30), primary_key=True)
    # A mark, never the name: people type a password into the wrong box.
    who: Mapped[str] = mapped_column(String(64), primary_key=True)
    network: Mapped[str] = mapped_column(String(50), primary_key=True)
    tries: Mapped[int] = mapped_column(Integer)
    last_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


_KEY = (SignInFailure.kind, SignInFailure.who, SignInFailure.network)


def _this(kind: str, who: str, network: str):
    return tuple_(*_KEY) == (kind, keys.mark("who tried", who), network)


def wait_for(db: Session, kind: str, who: str, network: str) -> int:
    """0 when this try may be looked at, and it is counted and saved. Otherwise
    the seconds to wait, and it isn't counted."""
    limit, now = TRIES[kind], clock.now()
    over = SignInFailure.last_at <= now - timedelta(seconds=limit.seconds)
    row = insert(SignInFailure).values(
        kind=kind, who=keys.mark("who tried", who), network=network, tries=1, last_at=now
    )
    counted = db.scalar(
        row.on_conflict_do_update(
            index_elements=[c.name for c in _KEY],
            set_={"tries": case((over, 1), else_=SignInFailure.tries + 1), "last_at": now},
            where=or_(over, SignInFailure.tries < limit.times),
        ).returning(SignInFailure.tries)
    )
    last = None if counted else db.scalar(select(SignInFailure.last_at).where(_this(kind, who, network)))
    db.commit()
    _forget_old(db, now)
    if counted or last is None:
        return 0 if counted else 1
    return max(1, math.ceil((last + timedelta(seconds=limit.seconds) - now).total_seconds()))


def give_back(db: Session, kind: str, who: str, network: str) -> None:
    """The try was right. Only its own count goes. The caller commits."""
    db.execute(
        update(SignInFailure)
        .where(_this(kind, who, network), SignInFailure.tries > 0)
        .values(tries=SignInFailure.tries - 1)
    )


def clear(db: Session, kind: str, who: str, network: str) -> None:
    """Signed in, with everything right. The caller commits."""
    db.execute(delete(SignInFailure).where(_this(kind, who, network)))


def _forget_old(db: Session, now: datetime) -> None:
    """Rows are made for any name anyone types, so old ones have to go. One that
    somebody else is at work on is left for the next time."""
    old = select(*_KEY).where(SignInFailure.last_at < now - _KEPT).limit(100).with_for_update(skip_locked=True)
    db.execute(delete(SignInFailure).where(tuple_(*_KEY).in_(old)))
    db.commit()
