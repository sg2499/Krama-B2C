"""What an Owner reads in Krama Control about Krama's own side."""

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.control_log import ControlLog
from app.database import get_db
from app.faults import Fault
from app.staff import Role, Staff, staff_only

AT_A_TIME = 50
owners = [Depends(staff_only(Role.OWNER))]
router = APIRouter(prefix="/api/control")


@router.get("/people", dependencies=owners)
def people(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    everyone = select(Staff).order_by(Staff.switched_off_at.is_not(None), Staff.name, Staff.sign_in_name)
    return [
        {
            "id": s.id,
            "name": s.name,
            "signInName": s.sign_in_name,
            "roles": s.roles,
            "state": "off" if s.switched_off_at else "ready" if s.password_hash else "not set up",
            "lastSignedInAt": s.last_signed_in_at,
        }
        for s in db.scalars(everyone)
    ]


@router.get("/history", dependencies=owners)
def history(before: int | None = Query(None, ge=1, le=2**31 - 1), db: Session = Depends(get_db)) -> dict[str, Any]:
    lines = select(ControlLog).order_by(ControlLog.id.desc()).limit(AT_A_TIME + 1)
    if before:
        lines = lines.where(ControlLog.id < before)
    found = db.scalars(lines).all()
    return {
        "lines": [
            {
                "id": e.id,
                "at": e.at,
                "who": e.who,
                "roles": e.roles,
                "what": e.what,
                "about": e.about,
                "before": e.before,
                "after": e.after,
                "reason": e.reason,
            }
            for e in found[:AT_A_TIME]
        ],
        "more": len(found) > AT_A_TIME,
    }


@router.get("/faults", dependencies=owners)
def faults(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    newest = select(Fault).order_by(Fault.day.desc(), Fault.times.desc(), Fault.page, Fault.kind).limit(200)
    return [
        {"day": f.day, "page": f.page, "kind": f.kind, "build": f.build, "place": f.place, "times": f.times}
        for f in db.scalars(newest)
    ]
