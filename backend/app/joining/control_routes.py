"""The Joining page of Krama Control: the switch, the invitations, and the
messages that didn't arrive. An Owner's only."""

from typing import Any, Literal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import clock, keys
from app.control_log import What, write
from app.courses.chapter_routes import Sent, Why
from app.database import get_db
from app.errors import refuse
from app.joining.gate import SWITCH, Gate, missing, switched_to
from app.joining.tables import INVITATION_LASTS, Invitation, Switch
from app.limits import limited
from app.outbox import NOT_DELIVERED, Message
from app.staff import Here, Role, staff_only
from app.two_step import new_invitation_code, plain

AT_MOST = 100
SAID = {Gate.CLOSED: "Closed", Gate.INVITED: "Invited Only", Gate.EVERYONE: "Everyone"}

router = APIRouter(prefix="/api/control/joining")
owner = staff_only(Role.OWNER)
careful = [Depends(limited("course change"))]


class Turn(Why):
    seen: Literal["closed", "invited", "everyone"]
    to: Literal["closed", "invited", "everyone"]


class NoMore(Sent):
    """A press with nothing to say."""


def _stands(one: Invitation) -> str:
    if one.used_at:
        return "used"
    if one.taken_back_at:
        return "taken back"
    return "over" if one.ends_at <= clock.now() else "waiting"


def _invitation(one: Invitation) -> dict[str, Any]:
    return {
        "id": one.id,
        "endsWith": one.ends_with,
        "madeAt": one.made_at,
        "endsAt": one.ends_at,
        "state": _stands(one),
        "usedAt": one.used_at,
    }


@router.get("", dependencies=[Depends(owner)])
def page(db: Session = Depends(get_db)) -> dict[str, Any]:
    made = db.scalars(select(Invitation).order_by(Invitation.made_at.desc(), Invitation.id).limit(AT_MOST))
    lost = db.scalars(
        select(Message).where(Message.state.in_(NOT_DELIVERED)).order_by(Message.id.desc()).limit(AT_MOST)
    )
    return {
        "switchedTo": switched_to(db),
        "missing": missing(db),
        "invitations": [_invitation(one) for one in made],
        # When, and what became of it. Who it was for is gone by then.
        "notDelivered": [
            {"id": m.id, "kind": m.kind, "madeAt": m.made_at, "state": m.state, "why": m.why} for m in lost
        ],
    }


@router.post("/switch", status_code=204, dependencies=careful)
def turn(sent: Turn, here: Here = Depends(owner), db: Session = Depends(get_db)) -> None:
    why, to, now = sent.reason, Gate(sent.to), clock.now()
    db.execute(insert(Switch).values(name=SWITCH, set_to=Gate.CLOSED, changed_at=now).on_conflict_do_nothing())
    row = db.scalars(select(Switch).where(Switch.name == SWITCH).with_for_update()).one()
    was = switched_to(db)
    if was != sent.seen:
        refuse("SEEN_CHANGED")
    if to == was:
        refuse("SWITCH_SAME")
    if to is not Gate.CLOSED and missing(db):
        refuse("JOINING_NOT_READY")
    row.set_to, row.changed_at = to, now
    write(db, here.staff, What.JOINING, "Joining", before=SAID[was], after=SAID[to], reason=why)
    db.commit()


@router.post("/invitations", dependencies=careful)
def invite(sent: NoMore, here: Here = Depends(owner), db: Session = Depends(get_db)) -> dict[str, Any]:
    """The code is in this answer and nowhere else. The server keeps its mark."""
    code, now = new_invitation_code(), clock.now()
    made = Invitation(
        code_mark=keys.mark("invitation", plain(code)),
        ends_with=code[-4:],
        made_at=now,
        ends_at=now + INVITATION_LASTS,
    )
    db.add(made)
    db.flush()
    write(db, here.staff, What.INVITED, f"Invitation Ending {made.ends_with}")
    about = _invitation(made)
    db.commit()
    return {**about, "code": code}


@router.post("/invitations/{invitation_id}/take-back", status_code=204, dependencies=careful)
def take_back(invitation_id: str, sent: NoMore, here: Here = Depends(owner), db: Session = Depends(get_db)) -> None:
    one = db.scalar(select(Invitation).where(Invitation.id == invitation_id).with_for_update())
    if not one:
        refuse("NOT_FOUND")
    if _stands(one) != "waiting":
        refuse("INVITATION_OVER")
    one.taken_back_at = clock.now()
    write(db, here.staff, What.INVITATION_BACK, f"Invitation Ending {one.ends_with}")
    db.commit()
