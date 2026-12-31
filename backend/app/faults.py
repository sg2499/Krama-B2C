"""A page that broke tells us which page, which build and which kind of fault
(R8). Never who, and nothing that was typed.

Reports are counted, not kept one by one: there is no row for a visit, no
address and no time of day beyond first and last. Every part has to match a
list or an exact shape. Anything else is written as "other", never cut short:
half a name is still a name.
"""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Body, Depends
from sqlalchemy import CheckConstraint, Date, DateTime, Integer, String, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.database import Base, get_db
from app.limits import limited

INDIA = timezone(timedelta(hours=5, minutes=30))
KEPT_DAYS = 90
# After this many different faults in a day, new ones are counted together.
KINDS_A_DAY = 500
OTHER = "other"

# Every page there is. A test on the website's side fails when a page is added
# there and not here.
PAGES = frozenset(
    [
        "/",
        "/account",
        "/buddy",
        "/learn",
        "/learn/[chapterId]",
        "/lesson/[skillId]",
        "/plan",
        "/progress",
        "/proof/[skillId]",
        "/recovery/[skillId]",
        "/skill/[skillId]",
        "/sunday",
        "/today",
        "/step/[skillId]",
        "/welcome",
        "/forgotten-password",
        "/forgotten-password/code",
        "/forgotten-password/done",
        "/forgotten-password/new",
        "/help",
        "/how-it-works",
        "/join",
        "/join/confirm",
        "/join/ready",
        "/join/sign-in",
        "/join/your-child",
        "/join/your-say",
        "/money-promise",
        "/privacy",
        "/refunds",
        "/safety",
        "/sign-in",
        "/terms",
        "/try",
        "/what-you-get",
    ]
)
CONTROL_PAGES = frozenset(
    [
        "/control",
        "/control/families",
        "/control/families/[familyId]",
        "/control/history",
        "/control/learning/courses",
        "/control/learning/insights",
        "/control/learning/path",
        "/control/review/questions",
        "/control/review/replies",
        "/control/review/worrying",
        "/control/settings/buddy",
        "/control/settings/buddy/words",
        "/control/settings/notices",
        "/control/settings/plans",
        "/control/today",
        "/desk",
        "/desk/first-time",
        "/desk/history",
        "/desk/your-sign-in",
        "/desk/pages-that-broke",
        "/desk/courses",
        "/desk/courses/[chapter]",
        "/desk/courses/[chapter]/[skill]",
        "/desk/people",
    ]
)
KINDS = frozenset(
    [
        "ChunkLoadError",
        "Error",
        "RangeError",
        "ReferenceError",
        "SecurityError",
        "ServerError",
        "SyntaxError",
        "TypeError",
    ]
)
_BUILD = re.compile(r"[0-9a-f]{7}")
# The fingerprint in a script's file name, with the line and column. Sixteen
# characters with a letter among them, so a phone number can't pass for one.
_PLACE = re.compile(r"(?=[0-9]*[a-f])[0-9a-f]{16}:[0-9]{1,5}:[0-9]{1,7}")

# The page says "Krama is not told that you opened this." The website never sends
# a report from it. If one comes all the same, it is dropped, not renamed.
NEVER_TOLD = "talk-to-someone"


class Fault(Base):
    __tablename__ = "faults"
    __table_args__ = (CheckConstraint("times > 0", name="times"),)

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    page: Mapped[str] = mapped_column(String(80), primary_key=True)
    kind: Mapped[str] = mapped_column(String(40), primary_key=True)
    build: Mapped[str] = mapped_column(String(7), primary_key=True)
    place: Mapped[str] = mapped_column(String(40), primary_key=True)
    times: Mapped[int] = mapped_column(Integer)
    first_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


@dataclass(frozen=True)
class Report:
    page: str
    kind: str
    build: str
    place: str


def clean(sent: Mapping[str, Any]) -> Report | None:
    """What may be kept of a report, or None when nothing may."""

    def text(name: str) -> str:
        value = sent.get(name)
        return value if isinstance(value, str) else ""

    if NEVER_TOLD in text("page").lower():
        return None
    return Report(
        page=text("page") if text("page") in PAGES | CONTROL_PAGES else OTHER,
        kind=text("kind") if text("kind") in KINDS else OTHER,
        build=text("build") if _BUILD.fullmatch(text("build")) else OTHER,
        place=text("place") if _PLACE.fullmatch(text("place")) else OTHER,
    )


def count(db: Session, report: Report, now: datetime | None = None) -> None:
    now = now or datetime.now(UTC)
    today = now.astimezone(INDIA).date()
    db.execute(delete(Fault).where(Fault.day < today - timedelta(days=KEPT_DAYS)))
    key = {"day": today, "page": report.page, "kind": report.kind, "build": report.build, "place": report.place}
    known = db.get(Fault, tuple(key.values())) is not None
    if not known and db.scalar(select(func.count()).select_from(Fault).where(Fault.day == today)) >= KINDS_A_DAY:
        key = {"day": today, "page": OTHER, "kind": OTHER, "build": OTHER, "place": OTHER}
    row = insert(Fault).values(**key, times=1, first_at=now, last_at=now)
    db.execute(
        row.on_conflict_do_update(
            index_elements=list(key),
            set_={"times": Fault.times + 1, "last_at": func.greatest(Fault.last_at, row.excluded.last_at)},
        )
    )
    db.commit()


router = APIRouter(prefix="/api")


@router.post("/faults", status_code=204, dependencies=[Depends(limited("faults"))])
def tell_us(sent: dict[str, Any] = Body(), db: Session = Depends(get_db)) -> None:
    report = clean(sent)
    if report:
        count(db, report)
