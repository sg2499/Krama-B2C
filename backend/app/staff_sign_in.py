"""Signing in to Krama Control, and looking after one's own sign-in.

Two steps, always: a password, then a code. The first gives the page a sealed
ticket and no more. Every try is counted before it is looked at (app/tries.py),
slow work is done with nothing held, and only then is the person's row taken and
everything asked once more.
"""

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app import clock, keys, passwords, tries, two_step
from app.control_log import What, write
from app.database import get_db
from app.errors import refuse
from app.limits import limited
from app.network import network_of
from app.staff import (
    AT_MOST,
    Here,
    Staff,
    StaffCode,
    StaffSession,
    anyone_at_krama,
    codes_left,
    end_sessions,
    forget_cookie,
    from_control,
    idle_limit,
    live,
    lock,
    sign_in,
)

SECOND_STEP_SECONDS = 5 * 60
SET_UP_SECONDS = 15 * 60
START_CODE_LASTS = timedelta(hours=24)

router = APIRouter(prefix="/api/staff")
at_the_door = [Depends(from_control), Depends(limited("staff sign-in"))]
careful = [Depends(limited("staff security"))]


class Sent(BaseModel):
    model_config = ConfigDict(extra="forbid")


Name = Field(min_length=1, max_length=100)
Password = Field(min_length=1, max_length=1000)
Code = Field(min_length=1, max_length=60)
Ticket = Field(min_length=1, max_length=4000)


class NameAndPassword(Sent):
    signInName: str = Name
    password: str = Password


class StartCode(Sent):
    signInName: str = Name
    startCode: str = Code
    password: str = Password


class TicketAndCode(Sent):
    ticket: str = Ticket
    code: str = Code


class PasswordAndCode(Sent):
    password: str = Password
    code: str = Code


class NewPassword(PasswordAndCode):
    newPassword: str = Password


# --- the pieces -------------------------------------------------------------------


def _name(typed: str) -> str:
    return typed.strip().lower()


def _count(db: Session, kind: str, who: str, network: str, code: str) -> None:
    wait = tries.wait_for(db, kind, who, network)
    if wait:
        refuse(code, retry_after=wait)


def _count_code(db: Session, staff_id: str, network: str) -> None:
    _count(db, "code", staff_id, network, "TOO_MANY_CODES")
    _count(db, "code from everywhere", staff_id, tries.EVERYWHERE, "TOO_MANY_CODES")


def _right_code(db: Session, staff_id: str, network: str) -> None:
    tries.clear(db, "code", staff_id, network)
    tries.give_back(db, "code from everywhere", staff_id, tries.EVERYWHERE)


def _print(password_hash: str | None) -> str:
    """Says which password was proved, without saying anything about it."""
    return keys.mark("which password", password_hash or "")


def _still(db: Session, staff_id: str, proved: str) -> Staff:
    """The person's row, held, if the password that was proved is still theirs."""
    staff = lock(db, staff_id)
    if not staff or not staff.password_hash or _print(staff.password_hash) != proved:
        refuse("START_AGAIN")
    return staff


def _spend(db: Session, staff: Staff, typed: str) -> str:
    """Uses up a code of this person's, whose row is held. Says which kind."""
    typed = two_step.plain(typed)
    if two_step.SIX_DIGITS.fullmatch(typed):
        step = two_step.step_of(keys.take_out(staff.two_step_secret), typed)
        if step is None:
            refuse("CODE_WRONG")
        if staff.last_step is not None and step <= staff.last_step:
            refuse("CODE_USED")
        staff.last_step = step
        return "authenticator"
    spent = db.execute(
        update(StaffCode)
        .where(
            StaffCode.staff_id == staff.id,
            StaffCode.kind == "back-up",
            StaffCode.code_mark == keys.mark("back-up code", typed),
            StaffCode.used_at.is_(None),
        )
        .values(used_at=clock.now())
    ).rowcount
    if not spent:
        refuse("CODE_WRONG")
    return "back-up"


def _new_back_up_codes(db: Session, staff: Staff) -> list[str]:
    """The old ones stop working in the same step."""
    db.execute(delete(StaffCode).where(StaffCode.staff_id == staff.id, StaffCode.kind == "back-up"))
    codes = two_step.new_back_up_codes()
    db.add_all(
        StaffCode(staff_id=staff.id, kind="back-up", code_mark=keys.mark("back-up code", two_step.plain(c)))
        for c in codes
    )
    return codes


def _about_me(db: Session, staff: Staff, session: StaffSession) -> dict[str, Any]:
    idle = idle_limit(db)
    return {
        "name": staff.name,
        "signInName": staff.sign_in_name,
        "roles": staff.roles,
        "backUpCodesLeft": codes_left(db, staff.id),
        # When the page has to be covered, if nothing more is asked of the server.
        "idleInSeconds": int((session.last_used_at + idle - clock.now()).total_seconds()),
        "idleAfterSeconds": int(idle.total_seconds()),
        "endsInSeconds": int((session.started_at + AT_MOST - clock.now()).total_seconds()),
    }


def _new_square(secret: str, staff: Staff, ticket: str) -> dict[str, str]:
    return {"ticket": ticket, "secret": secret, "square": two_step.square_of(secret, staff.sign_in_name)}


# --- signing in -------------------------------------------------------------------


@router.post("/sign-in", dependencies=at_the_door)
def first_step(sent: NameAndPassword, request: Request, db: Session = Depends(get_db)) -> dict[str, str]:
    name, network = _name(sent.signInName), network_of(request)
    _count(db, "password", name, network, "TOO_MANY_PASSWORDS")
    staff = db.scalar(select(Staff).where(Staff.sign_in_name == name, Staff.switched_off_at.is_(None)))
    staff_id, kept = (staff.id, staff.password_hash) if staff else (None, None)
    # The same work and the same words, whether the name is anybody's or not (S2).
    if not passwords.matches(db, sent.password, kept):
        refuse("SIGN_IN_WRONG")
    tries.give_back(db, "password", name, network)
    db.commit()
    return {"ticket": keys.seal("second step", {"staff": staff_id, "proved": _print(kept)})}


@router.post("/sign-in/code", dependencies=at_the_door)
def second_step(
    sent: TicketAndCode, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict[str, Any]:
    ticket = keys.unseal("second step", sent.ticket, SECOND_STEP_SECONDS)
    if not ticket:
        refuse("START_AGAIN")
    network = network_of(request)
    _count_code(db, ticket["staff"], network)
    staff = _still(db, ticket["staff"], ticket["proved"])
    if _spend(db, staff, sent.code) == "back-up":
        write(db, staff, What.BACK_UP_CODE, staff.name, after=f"{codes_left(db, staff.id)} left")
    # Only now are the counts put away: a right password alone clears nothing of
    # the code's, or four wrong codes and a password could go round for ever.
    _right_code(db, staff.id, network)
    tries.clear(db, "password", staff.sign_in_name, network)
    session = sign_in(db, staff, request, response)
    me = _about_me(db, staff, session)
    db.commit()
    return me


@router.post("/start", dependencies=at_the_door)
def use_start_code(sent: StartCode, request: Request, db: Session = Depends(get_db)) -> dict[str, str]:
    """A person's first sign-in, or the way back in. Nothing is saved yet, and
    the code isn't used up, until a code from the authenticator has come back."""
    name, network = _name(sent.signInName), network_of(request)
    _count(db, "start code", name, network, "TOO_MANY_CODES")
    found = db.execute(
        select(Staff, StaffCode.id)
        .join(StaffCode, StaffCode.staff_id == Staff.id)
        .where(
            Staff.sign_in_name == name,
            Staff.switched_off_at.is_(None),
            StaffCode.code_mark == keys.mark("start code", two_step.plain(sent.startCode)),
            *_unspent(),
        )
    ).first()
    if not found:
        refuse("START_CODE_WRONG")
    tries.give_back(db, "start code", name, network)
    db.commit()
    staff, code_id = found
    staff_id = staff.id
    wrong = passwords.problem_with(sent.password, name)
    if wrong:
        refuse(wrong)
    kept = passwords.keep(db, sent.password)
    secret = two_step.new_secret()
    ticket = keys.seal("set up", {"staff": staff_id, "start": code_id, "password": kept, "secret": secret})
    return _new_square(secret, staff, ticket)


@router.post("/start/finish", dependencies=at_the_door)
def finish_start(
    sent: TicketAndCode, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict[str, Any]:
    ticket = keys.unseal("set up", sent.ticket, SET_UP_SECONDS)
    if not ticket:
        refuse("START_AGAIN")
    network = network_of(request)
    _count_code(db, ticket["staff"], network)
    step = two_step.step_of(ticket["secret"], two_step.plain(sent.code))
    if step is None:
        refuse("NEW_CODE_WRONG")
    staff = lock(db, ticket["staff"])
    spent = (
        staff
        and db.execute(
            update(StaffCode).where(StaffCode.id == ticket["start"], *_unspent()).values(used_at=clock.now())
        ).rowcount
    )
    if not staff or not spent:
        refuse("START_AGAIN")
    staff.password_hash, staff.two_step_secret = ticket["password"], keys.lock_away(ticket["secret"])
    staff.last_step = step
    codes = _new_back_up_codes(db, staff)
    _right_code(db, staff.id, network)
    tries.clear(db, "password", staff.sign_in_name, network)
    session = sign_in(db, staff, request, response)
    write(db, staff, What.SET_UP, staff.name)
    db.flush()
    me = _about_me(db, staff, session)
    db.commit()
    return {"me": me, "backUpCodes": codes}


def _unspent():
    return (StaffCode.kind == "start", StaffCode.used_at.is_(None), StaffCode.ends_at > clock.now())


# --- being signed in --------------------------------------------------------------


@router.get("/me")
def me(here: Here = Depends(anyone_at_krama(counts_as_use=False)), db: Session = Depends(get_db)) -> dict[str, Any]:
    """The page asks this by itself, so it doesn't count as being at work."""
    return _about_me(db, here.staff, here.session)


@router.post("/sign-out", status_code=204)
def sign_out(response: Response, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)) -> None:
    here.session.ended_at = clock.now()
    db.commit()
    forget_cookie(response)


@router.get("/devices")
def devices(here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    mine = select(StaffSession).where(StaffSession.staff_id == here.staff.id, live(here.idle))
    return [
        {
            "id": s.id,
            "device": s.device,
            "startedAt": s.started_at,
            "lastUsedAt": s.last_used_at,
            "here": s.id == here.session.id,
        }
        for s in db.scalars(mine.order_by(StaffSession.last_used_at.desc(), StaffSession.id))
    ]


@router.post("/devices/{device_id}/end", status_code=204)
def end_device(device_id: str, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)) -> None:
    """Somebody else's device, one that is over and one that never was are all
    the same "not there" (F3)."""
    ended = db.scalar(
        update(StaffSession)
        .where(StaffSession.id == device_id, StaffSession.staff_id == here.staff.id, live(here.idle))
        .values(ended_at=clock.now())
        .returning(StaffSession.device)
    )
    if ended is None:
        refuse("NOT_FOUND")
    write(db, here.staff, What.DEVICE_ENDED, here.staff.name, before=ended)
    db.commit()


# --- changing one's own sign-in ---------------------------------------------------


def _prove(db: Session, here: Here, request: Request, password: str) -> tuple[str, str]:
    """Being signed in is not enough for these: somebody may have found the
    screen open. Gives back who it is and which password was proved."""
    staff_id, name, kept = here.staff.id, here.staff.sign_in_name, here.staff.password_hash
    network = network_of(request)
    _count(db, "password", name, network, "TOO_MANY_PASSWORDS")
    if not passwords.matches(db, password, kept):
        refuse("PASSWORD_WRONG")
    tries.give_back(db, "password", name, network)
    db.commit()
    return staff_id, _print(kept)


def _spend_own(db: Session, staff_id: str, proved: str, request: Request, code: str) -> Staff:
    network = network_of(request)
    _count_code(db, staff_id, network)
    staff = _still(db, staff_id, proved)
    _spend(db, staff, code)
    _right_code(db, staff_id, network)
    return staff


@router.post("/password", dependencies=careful)
def change_password(
    sent: NewPassword, request: Request, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)
) -> dict[str, int]:
    session_id = here.session.id
    wrong = passwords.problem_with(sent.newPassword, here.staff.sign_in_name)
    if wrong:
        refuse(wrong)
    staff_id, proved = _prove(db, here, request, sent.password)
    if sent.newPassword == sent.password:
        refuse("PASSWORD_SAME")
    kept = passwords.keep(db, sent.newPassword)
    staff = _spend_own(db, staff_id, proved, request, sent.code)
    staff.password_hash = kept
    # A ticket from the old password is worth nothing from here on (S7).
    ended = end_sessions(db, staff_id, but=session_id)
    write(db, staff, What.PASSWORD, staff.name)
    db.commit()
    return {"otherDevicesSignedOut": ended}


@router.post("/phone", dependencies=careful)
def new_phone(
    sent: PasswordAndCode, request: Request, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)
) -> dict[str, str]:
    session_id = here.session.id
    staff_id, proved = _prove(db, here, request, sent.password)
    staff = _spend_own(db, staff_id, proved, request, sent.code)
    secret = two_step.new_secret()
    ticket = keys.seal(
        "new phone",
        {
            "staff": staff_id,
            "session": session_id,
            "proved": proved,
            "secret": secret,
            # Of two moves begun, only the first one finished counts.
            "instead_of": keys.mark("which phone", staff.two_step_secret or ""),
        },
    )
    answer = _new_square(secret, staff, ticket)
    db.commit()
    return answer


@router.post("/phone/finish", dependencies=careful)
def finish_new_phone(
    sent: TicketAndCode, request: Request, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)
) -> dict[str, Any]:
    ticket = keys.unseal("new phone", sent.ticket, SET_UP_SECONDS)
    if not ticket or ticket["session"] != here.session.id:
        refuse("START_AGAIN")
    staff_id, session_id, network = here.staff.id, here.session.id, network_of(request)
    _count_code(db, staff_id, network)
    step = two_step.step_of(ticket["secret"], two_step.plain(sent.code))
    if step is None:
        refuse("NEW_CODE_WRONG")
    staff = _still(db, staff_id, ticket["proved"])
    if keys.mark("which phone", staff.two_step_secret or "") != ticket["instead_of"]:
        refuse("START_AGAIN")
    staff.two_step_secret, staff.last_step = keys.lock_away(ticket["secret"]), step
    codes = _new_back_up_codes(db, staff)
    ended = end_sessions(db, staff_id, but=session_id)
    _right_code(db, staff_id, network)
    write(db, staff, What.NEW_PHONE, staff.name)
    db.commit()
    return {"backUpCodes": codes, "otherDevicesSignedOut": ended}


@router.post("/back-up-codes", dependencies=careful)
def make_new_codes(
    sent: PasswordAndCode, request: Request, here: Here = Depends(anyone_at_krama()), db: Session = Depends(get_db)
) -> dict[str, list[str]]:
    staff_id, proved = _prove(db, here, request, sent.password)
    staff = _spend_own(db, staff_id, proved, request, sent.code)
    codes = _new_back_up_codes(db, staff)
    write(db, staff, What.NEW_CODES, staff.name)
    db.commit()
    return {"backUpCodes": codes}


# --- a start code, made on the server only ----------------------------------------


def make_start_code(db: Session, staff: Staff) -> str:
    """For scripts/staff.py. No page can ask for one: whoever holds an Owner's
    open screen could otherwise take over anybody's sign-in. Everything the
    person had stops at once. The caller holds the row, and commits."""
    db.execute(delete(StaffCode).where(StaffCode.staff_id == staff.id))
    end_sessions(db, staff.id)
    staff.password_hash = staff.two_step_secret = staff.last_step = None
    code = two_step.new_start_code()
    db.add(
        StaffCode(
            staff_id=staff.id,
            kind="start",
            code_mark=keys.mark("start code", two_step.plain(code)),
            ends_at=clock.now() + START_CODE_LASTS,
        )
    )
    return code
