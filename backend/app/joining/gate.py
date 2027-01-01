"""Who can join now. One place, asked by every step and by Krama Control."""

from enum import StrEnum

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.joining.tables import Switch
from app.purpose import MADE_UP, Purpose

SWITCH = "joining"
# The classes that have a course: board and class. The page draws what it is sent.
CLASSES = (("CBSE", "5"),)


class Gate(StrEnum):
    CLOSED = "closed"
    INVITED = "invited"
    EVERYONE = "everyone"


def _holds(db: Session) -> str | None:
    return db.scalar(select(Purpose.holds))


def missing(db: Session) -> list[str]:
    """What has to be there before anybody can join, and isn't."""
    found = []
    if not settings.contact_key:
        found.append("key")
    if not settings.mail:
        found.append("email")
    if _holds(db) != MADE_UP:
        # For a real family somebody has to check that this is an adult. How is the
        # lawyer's to say, and until it is built no real parent can join (D3).
        found.append("adult")
    return found


def switched_to(db: Session) -> Gate:
    """Only the exact words open it (T17)."""
    said = db.scalar(select(Switch.set_to).where(Switch.name == SWITCH))
    return Gate(said) if said in (Gate.INVITED, Gate.EVERYONE) else Gate.CLOSED


def gate(db: Session) -> Gate:
    return Gate.CLOSED if missing(db) else switched_to(db)


def may_write_to(db: Session, address: str) -> bool:
    """While the families are made up, only to addresses on Shailesh's own list. It
    is set on the server and never in this repository, which anyone can read."""
    holds = _holds(db)
    return bool(settings.mail) and (holds == "real" or (holds == MADE_UP and address in settings.mail.only_to))
