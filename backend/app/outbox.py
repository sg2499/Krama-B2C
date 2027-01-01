"""Messages to parents, and the one worker that sends them.

A message is written together with what it is about, or not at all, and the
worker sends it after. Who it is for and what it says are sealed, and wiped as
soon as it is done with.

While a new version goes live two servers run side by side for a few minutes. So
a message is claimed before it is sent, and only whoever claimed it may say what
became of it. One whose claim is old was cut off in the middle: it may have been
sent, so it is **Not Known** and never sent again by itself. Krama Control shows
it to a person (W2).
"""

import logging
import threading
from datetime import datetime, timedelta

from sqlalchemy import CheckConstraint, DateTime, Identity, SmallInteger, String, Text, delete, select, update
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import clock, keys, mail
from app.config import settings
from app.database import Base, SessionLocal
from app.joining.gate import may_write_to
from app.joining.tables import LASTS, Code, Joining, new_id
from app.log_safety import LOGGER

logger = logging.getLogger(LOGGER)

CODE = "code"
WAITING, SENDING, SENT = "waiting", "sending", "sent"
REFUSED, TOO_LATE, NOT_ALLOWED, NOT_KNOWN = "refused", "too late", "not allowed", "not known"
# What a person at Krama should see.
NOT_DELIVERED = (REFUSED, TOO_LATE, NOT_ALLOWED, NOT_KNOWN)

# Longer than one sending can take (app/mail.py), however slow each step is.
STUCK_AFTER = timedelta(minutes=5)
TRY_AGAIN_AFTER = timedelta(seconds=20)
REMEMBERED = timedelta(days=30)
LOOKS_EVERY = 10.0
TIDIES_EVERY = timedelta(minutes=1)


class Message(Base):
    __tablename__ = "outbox"
    __table_args__ = (
        CheckConstraint("kind in ('code')", name="kind"),
        CheckConstraint(
            "state in ('waiting', 'sending', 'sent', 'refused', 'too late', 'not allowed', 'not known')", name="state"
        ),
        CheckConstraint(
            "(state in ('waiting', 'sending')) = (sealed is not null) and (sealed is null) = (done_at is not null)",
            name="wiped_once_done",
        ),
        CheckConstraint("state <> 'sending' or (claim is not null and claimed_at is not null)", name="claimed"),
    )

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    kind: Mapped[str] = mapped_column(String(20))
    sealed: Mapped[str | None] = mapped_column(Text)
    state: Mapped[str] = mapped_column(String(12), default=WAITING, index=True)
    made_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    not_before: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # A code that has run out is no use to anybody.
    not_after: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    tries: Mapped[int] = mapped_column(SmallInteger, default=0)
    claim: Mapped[str | None] = mapped_column(String(36))
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    done_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # A number or the kind of an error. Never the other side's sentence.
    why: Mapped[str] = mapped_column(String(60), default="")


def put(db: Session, kind: str, to: str, subject: str, body: str, lasts: timedelta) -> None:
    """The caller commits it with what it is about, and then calls wake()."""
    now = clock.now()
    sealed = keys.seal_contact("message", {"to": to, "subject": subject, "body": body})
    db.add(Message(kind=kind, sealed=sealed, made_at=now, not_before=now, not_after=now + lasts))


# --- sending ----------------------------------------------------------------------


def _claim(db: Session) -> Message | None:
    """One that nobody else is at work on. The claim is saved before a word goes out."""
    now = clock.now()
    found = db.scalar(
        select(Message)
        .where(Message.state == WAITING, Message.not_before <= now)
        .order_by(Message.id)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if found:
        found.state, found.claim, found.claimed_at, found.tries = SENDING, new_id(), now, found.tries + 1
    db.commit()
    return found


def _say(db: Session, message_id: int, claim: str, state: str, why: str = "") -> None:
    """Only whoever claimed it, and only while the claim still stands."""
    now = clock.now()
    became = (
        {"state": WAITING, "claim": None, "claimed_at": None, "not_before": now + TRY_AGAIN_AFTER}
        if state == WAITING
        else {"state": state, "sealed": None, "done_at": now}
    )
    db.execute(
        update(Message)
        .where(Message.id == message_id, Message.claim == claim, Message.state == SENDING)
        .values(why=why[:60], **became)
    )
    db.commit()


def send_one() -> bool:
    """True when there was one to send. Nothing is held open while it goes out."""
    if not settings.mail:
        return False
    with SessionLocal() as db:
        message = _claim(db)
        if not message:
            return False
        number, claim, late = message.id, message.claim, message.not_after <= clock.now()
        letter = keys.open_contact("message", message.sealed)
        allowed = may_write_to(db, letter["to"])
        db.rollback()
        if late or not allowed:
            _say(db, number, claim, TOO_LATE if late else NOT_ALLOWED)
            return True
        try:
            mail.send(settings.mail, letter["to"], letter["subject"], letter["body"], claim)
            became, why = SENT, ""
        except mail.NotSent as no:
            became, why = WAITING, str(no)
        except mail.Refused as no:
            became, why = REFUSED, str(no)
        except mail.NotKnown as no:
            became, why = NOT_KNOWN, str(no)
        if became != SENT:
            logger.warning("Message %s is %s: %s", number, became, why)
        _say(db, number, claim, became, why)
        return True


# --- putting away -----------------------------------------------------------------


def tidy() -> None:
    now = clock.now()
    with SessionLocal() as db:
        cut_off = db.execute(
            update(Message)
            .where(Message.state == SENDING, Message.claimed_at < now - STUCK_AFTER)
            .values(state=NOT_KNOWN, sealed=None, done_at=now, why="cut off")
        ).rowcount
        # Also when there is nobody to send them any more: what is in them has to go.
        db.execute(
            update(Message)
            .where(Message.state == WAITING, Message.not_after <= now)
            .values(state=TOO_LATE, sealed=None, done_at=now)
        )
        db.execute(delete(Message).where(Message.done_at < now - REMEMBERED))
        db.commit()
        # What a parent typed and didn't finish (D5).
        db.execute(delete(Joining).where(Joining.started_at <= now - LASTS))
        db.execute(delete(Code).where(Code.ends_at <= now))
        db.commit()
    if cut_off:
        logger.warning("%s messages were cut off while they were being sent.", cut_off)


# --- the worker -------------------------------------------------------------------

_wake = threading.Event()


def wake() -> None:
    """There is something to send. Without it the worker finds out by itself."""
    _wake.set()


class Worker(threading.Thread):
    """Beside the server, in the same process. A fault in it is logged without
    anybody's words, and it goes on."""

    def __init__(self) -> None:
        super().__init__(name="outbox", daemon=True)
        self._over = threading.Event()
        self._tidied: datetime | None = None

    def run(self) -> None:
        while not self._over.is_set():
            # Before the work, so that what comes in meanwhile isn't left waiting.
            _wake.clear()
            try:
                self.once()
            except Exception:
                logger.exception("The worker stumbled")
            _wake.wait(LOOKS_EVERY)

    def once(self) -> None:
        now = clock.now()
        if not self._tidied or now - self._tidied >= TIDIES_EVERY:
            self._tidied = now
            tidy()
        while not self._over.is_set() and send_one():
            pass

    def finish(self) -> None:
        """Lets the one that is going out go out. What it can't wait for is Not Known."""
        self._over.set()
        wake()
        if self.is_alive():
            self.join(timeout=8)
