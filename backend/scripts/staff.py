"""The people who work in Krama Control. Run on the server, in Render's Shell:

    python scripts/staff.py list
    python scripts/staff.py add
    python scripts/staff.py code SIGN-IN-NAME     a new start code: a lost phone or password
    python scripts/staff.py roles SIGN-IN-NAME
    python scripts/staff.py off SIGN-IN-NAME

It asks for no password and shows none. A new person gets a start code: it works
once, for 24 hours, and with it they choose their own password in the browser.
Whoever runs this gives them the code by voice or by hand, never in a chat.

Each one says what it will do and waits for "yes" (T4). What was done is a line
in Change History.
"""

import argparse
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

from app import clock
from app.config import settings
from app.control_log import What, write
from app.database import SessionLocal
from app.purpose import MADE_UP, REAL, Purpose
from app.staff import SIGN_IN_NAME, Role, Staff, end_sessions, roles_said
from app.staff_sign_in import make_start_code


class NotDone(Exception):
    """Nothing was changed."""


def check_database(db: Session) -> None:
    """Rows put into a database with no mark would later look like somebody's."""
    try:
        holds = db.scalar(select(Purpose.holds))
    except ProgrammingError:
        holds = None
    if holds not in (MADE_UP, REAL):
        raise NotDone("This database isn’t ready yet. Run this first: python scripts/make_ready.py")


def find(db: Session, sign_in_name: str) -> Staff:
    staff = db.scalar(select(Staff).where(Staff.sign_in_name == sign_in_name.strip().lower()).with_for_update())
    if not staff:
        raise NotDone("Nobody has that sign-in name. See them all: python scripts/staff.py list")
    return staff


def ask(question: str) -> str:
    try:
        return input(question).strip()
    except EOFError:
        raise NotDone("Nothing was typed. Nothing was changed.") from None


def must(question: str, good, wrong: str) -> str:
    said = ask(question)
    if not good(said):
        raise NotDone(f"{wrong} Nothing was changed.")
    return said


def ask_why() -> str:
    why = must(
        "Why, in a few words (kept for good, so no phone numbers): ", lambda s: len(s) >= 8, "That is too short."
    )
    return why[:300]


def ask_roles() -> list[str]:
    for n, role in enumerate(Role, 1):
        print(f"  {n}  {role.title()}")
    picked = ask("Which roles? Type the numbers, for example 1 3: ").replace(",", " ").split()
    if not picked or any(p not in {"1", "2", "3"} for p in picked):
        raise NotDone("Type one or more of 1, 2 and 3. Nothing was changed.")
    return [role.value for n, role in enumerate(Role, 1) if str(n) in picked]


def sure(what: str) -> None:
    print(f"\n{what}")
    if ask('Type "yes" to do it: ') != "yes":
        raise NotDone("Nothing was changed.")


def show_code(staff: Staff, code: str) -> None:
    print(
        f"\nStart code for {staff.sign_in_name}, for 24 hours, once:\n\n    {code}\n\n"
        f"They open {settings.control_origin} and choose “Use a Start Code”.\n"
        "This is the only time it is shown. Never send it in a chat."
    )


def add(db: Session) -> None:
    name = must("Their name, as Change History will show it: ", lambda s: 2 <= len(s) <= 80, "2 to 80 letters.")
    sign_in_name = must(
        "Their sign-in name (small letters, numbers and dots, 3 to 40): ",
        SIGN_IN_NAME.fullmatch,
        "That can’t be a sign-in name.",
    )
    roles = ask_roles()
    sure(f"{name} will be able to sign in as {sign_in_name}, with: {roles_said(roles)}.")
    staff = Staff(name=name, sign_in_name=sign_in_name, roles=roles, added_at=clock.now())
    db.add(staff)
    try:
        db.flush()
    except IntegrityError:
        raise NotDone("Somebody has that sign-in name already. Nothing was changed.") from None
    code = make_start_code(db, staff)
    write(db, None, What.PERSON_ADDED, name, after=roles_said(roles))
    db.commit()
    show_code(staff, code)


def new_code(db: Session, sign_in_name: str) -> None:
    staff = find(db, sign_in_name)
    was_off = staff.switched_off_at is not None
    why = ask_why()
    sure(
        f"{staff.name} is signed out everywhere, and the old password, authenticator and back-up codes stop now."
        + (" It also switches this person back on." if was_off else "")
    )
    staff.switched_off_at = None
    code = make_start_code(db, staff)
    write(
        db,
        None,
        What.START_CODE,
        staff.name,
        before="Switched Off" if was_off else "",
        after="Switched On" if was_off else "",
        reason=why,
    )
    db.commit()
    show_code(staff, code)


def change_roles(db: Session, sign_in_name: str) -> None:
    staff = find(db, sign_in_name)
    print(f"{staff.name} has: {staff.roles_said}")
    roles = ask_roles()
    if roles == staff.roles:
        raise NotDone("Those are the roles this person has. Nothing was changed.")
    why = ask_why()
    sure(f"{staff.name} will have: {roles_said(roles)}. It counts at once, on every device.")
    write(db, None, What.ROLES, staff.name, before=staff.roles_said, after=roles_said(roles), reason=why)
    staff.roles = roles
    db.commit()
    print("Done.")


def switch_off(db: Session, sign_in_name: str) -> None:
    staff = find(db, sign_in_name)
    if staff.switched_off_at:
        raise NotDone("This person is switched off already.")
    why = ask_why()
    sure(f"{staff.name} is signed out everywhere and can’t sign in again until you make a new start code.")
    end_sessions(db, staff.id)
    staff.switched_off_at = clock.now()
    write(db, None, What.SWITCHED_OFF, staff.name, reason=why)
    db.commit()
    print("Done.")


def show_all(db: Session) -> None:
    everyone = db.scalars(select(Staff).order_by(Staff.sign_in_name)).all()
    if not everyone:
        print("Nobody yet. Add the first one: python scripts/staff.py add")
    for s in everyone:
        state = "switched off" if s.switched_off_at else "ready" if s.password_hash else "waiting for the start code"
        print(f"{s.sign_in_name}  |  {s.name}  |  {s.roles_said}  |  {state}")


def main(given: list[str] | None = None) -> None:
    reader = argparse.ArgumentParser(description="The people who work in Krama Control.")
    commands = reader.add_subparsers(dest="command", required=True)
    commands.add_parser("list")
    commands.add_parser("add")
    for name in ("code", "roles", "off"):
        commands.add_parser(name).add_argument("sign_in_name")
    asked = reader.parse_args(given)
    with SessionLocal() as db:
        check_database(db)
        db.rollback()
        # A person takes longer to answer than the server gives a request.
        db.connection().exec_driver_sql("set idle_in_transaction_session_timeout = '10min'")
        if asked.command == "list":
            show_all(db)
        elif asked.command == "add":
            add(db)
        else:
            {"code": new_code, "roles": change_roles, "off": switch_off}[asked.command](db, asked.sign_in_name)


if __name__ == "__main__":
    try:
        main()
    except NotDone as no:
        raise SystemExit(str(no)) from None
    except KeyboardInterrupt:
        raise SystemExit("\nStopped. Nothing was changed.") from None
