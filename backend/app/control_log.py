"""Change History: every change made in Krama Control, for good (T8).

A line is only ever added. The user of the database that the server works as has
no right to change or remove one (app/database.py), so a fault here can't. It is
no wall against somebody who has taken over the server itself: the owner's address
is there too. A line keeps the name and roles as they were on that day.
"""

from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, ForeignKey, Identity, String
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import clock
from app.database import Base
from app.staff import Staff


class What(StrEnum):
    """As it is read on the page."""

    PERSON_ADDED = "Person Added"
    START_CODE = "Start Code Made"
    ROLES = "Roles Changed"
    SWITCHED_OFF = "Switched Off"
    SET_UP = "Sign-In Set Up"
    BACK_UP_CODE = "Signed In With a Back-Up Code"
    PASSWORD = "Password Changed"
    NEW_PHONE = "Moved to a New Phone"
    NEW_CODES = "New Back-Up Codes Made"
    DEVICE_ENDED = "Device Signed Out"
    TEST_FAMILY = "Test Family Made"
    TEST_PASSWORD = "Test Child’s Password Changed"
    QUESTIONS_LOADED = "Questions Loaded"
    SIGNED_OFF = "Chapter Signed Off"
    OPENED = "Chapter Opened"
    CLOSED = "Chapter Closed"
    TAKEN_BACK = "Question Taken Back"
    BROUGHT_BACK = "Question Brought Back"
    JOINING = "Joining Changed"
    INVITED = "Invitation Made"
    INVITATION_BACK = "Invitation Taken Back"


# Who a line names when nobody was signed in: the script was run on the server.
THE_SERVER = "Krama’s server"


class ControlLog(Base):
    __tablename__ = "control_log"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    staff_id: Mapped[str | None] = mapped_column(ForeignKey("staff.id"))
    who: Mapped[str] = mapped_column(String(80))
    roles: Mapped[str] = mapped_column(String(80))
    what: Mapped[str] = mapped_column(String(60))
    about: Mapped[str] = mapped_column(String(120))
    before: Mapped[str] = mapped_column(String(300))
    after: Mapped[str] = mapped_column(String(300))
    reason: Mapped[str] = mapped_column(String(300))


def write(
    db: Session, who: Staff | None, what: What, about: str, before: str = "", after: str = "", reason: str = ""
) -> None:
    """Saved together with the change itself, or not at all: the caller commits."""
    db.add(
        ControlLog(
            at=clock.now(),
            staff_id=who.id if who else None,
            who=who.name if who else THE_SERVER,
            roles=who.roles_said if who else "",
            what=what.value,
            about=about,
            before=before,
            after=after,
            reason=reason,
        )
    )
