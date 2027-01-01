"""The six figures that prove an email is the parent's.

Six figures can be guessed, so what keeps them safe is how few guesses there
are: five for each code, counted before the code is looked at, ten minutes, and
only so many codes for one address (app/limits.py). What it is for and whose it
is are part of its mark, so a code for one thing is nothing anywhere else.
"""

import hmac
import secrets
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import clock, keys
from app.joining.tables import Code

JOINING = "joining"
# The email says how long in words (app/joining/routes.py).
LASTS = timedelta(minutes=10)
TRIES = 5
# Nobody needs a second one sooner, and the first stops when the second is made.
AGAIN_AFTER = timedelta(seconds=30)


def _mark(purpose: str, whose: str, code: str) -> str:
    return keys.mark("code in an email", f"{purpose}:{whose}:{code}")


def new_one(db: Session, purpose: str, whose: str, sent_to: str) -> str:
    """The one before it stops. The caller sends it, and commits both together."""
    code, now = f"{secrets.randbelow(1_000_000):06d}", clock.now()
    made = {
        "sent_to": sent_to,
        "code_mark": _mark(purpose, whose, code),
        "made_at": now,
        "ends_at": now + LASTS,
        "tries": 0,
        "used_at": None,
    }
    db.execute(
        insert(Code)
        .values(purpose=purpose, whose=whose, **made)
        .on_conflict_do_update(index_elements=["purpose", "whose"], set_=made)
    )
    return code


def just_sent(db: Session, purpose: str, whose: str, sent_to: str) -> int:
    """How many seconds until another may be asked for. 0 when one may be."""
    made_at = db.scalar(
        select(Code.made_at).where(
            Code.purpose == purpose, Code.whose == whose, Code.sent_to == sent_to, Code.used_at.is_(None)
        )
    )
    return max(0, int((made_at + AGAIN_AFTER - clock.now()).total_seconds())) if made_at else 0


@dataclass(frozen=True)
class Try:
    right: bool
    left: int
    sent_to: str
    mark: str


def try_one(db: Session, purpose: str, whose: str, typed: str) -> Try | None:
    """Counted and saved first, and only then looked at. None when there is no
    code that could still be right."""
    counted = db.execute(
        update(Code)
        .where(
            Code.purpose == purpose,
            Code.whose == whose,
            Code.used_at.is_(None),
            Code.ends_at > clock.now(),
            Code.tries < TRIES,
        )
        .values(tries=Code.tries + 1)
        .returning(Code.code_mark, Code.tries, Code.sent_to)
    ).first()
    db.commit()
    if not counted:
        return None
    mark = _mark(purpose, whose, typed)
    return Try(hmac.compare_digest(mark, counted.code_mark), TRIES - counted.tries, counted.sent_to, counted.code_mark)


def use(db: Session, purpose: str, whose: str, tried: Try) -> bool:
    """A right one, once. Not if another has been sent since. The caller commits it
    together with what it was for."""
    return bool(
        db.execute(
            update(Code)
            .where(
                Code.purpose == purpose,
                Code.whose == whose,
                Code.code_mark == tried.mark,
                Code.used_at.is_(None),
            )
            .values(used_at=clock.now())
        ).rowcount
    )
