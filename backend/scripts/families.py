"""Made-up families, to try Krama Home with. Run on the server, in Render's Shell:

    python scripts/families.py list
    python scripts/families.py add                       the next made-up family
    python scripts/families.py password SIGN-IN-NAME     a new password for one child

It works only on a database marked "made-up". It asks for no name, so nobody
real can be typed in by mistake, and for no password: it makes one and shows it
once. Each change waits for "yes", and is a line in Change History (T4).
"""

import argparse
import secrets
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

from app import clock, passwords
from app.children import Child, ChildSignIn, Consent, Parent, change_password, lock_sign_in, today_of
from app.config import settings
from app.control_log import What, write
from app.database import SessionLocal
from app.purpose import MADE_UP, Purpose
from scripts.staff import NotDone, sure

# Every one is invented. The first has two children, who must never see each other.
FAMILIES = (
    ("Meera", (("Anaya", "anaya.r"), ("Kabir", "kabir.r"))),
    ("Farhan", (("Zoya", "zoya.k"),)),
    ("Lakshmi", (("Dev", "dev.nair"), ("Tara", "tara.nair"))),
)
BOARD, CLASS_LEVEL = "CBSE", "5"
WORDING = "made-up family"

# Short, easy to read out, and none of them a name.
WORDS = [
    "amber",
    "anchor",
    "apple",
    "apron",
    "arrow",
    "autumn",
    "bamboo",
    "banjo",
    "basket",
    "beacon",
    "berry",
    "bicycle",
    "blanket",
    "bottle",
    "breeze",
    "bridge",
    "bronze",
    "bucket",
    "butter",
    "button",
    "cabin",
    "candle",
    "canoe",
    "canvas",
    "carpet",
    "castle",
    "cedar",
    "cherry",
    "chimney",
    "circle",
    "clover",
    "coconut",
    "copper",
    "coral",
    "cotton",
    "cricket",
    "crystal",
    "curtain",
    "daisy",
    "dolphin",
    "drum",
    "eagle",
    "engine",
    "falcon",
    "feather",
    "fern",
    "fiddle",
    "flute",
    "forest",
    "fountain",
    "galaxy",
    "garden",
    "ginger",
    "glacier",
    "grape",
    "guitar",
    "hammer",
    "harbour",
    "hazel",
    "honey",
    "island",
    "jacket",
    "jasmine",
    "jigsaw",
    "jungle",
    "kettle",
    "kite",
    "ladder",
    "lantern",
    "lemon",
    "lily",
    "lobster",
    "lotus",
    "magnet",
    "mango",
    "maple",
    "marble",
    "meadow",
    "mirror",
    "monsoon",
    "mosaic",
    "mountain",
    "needle",
    "nutmeg",
    "ocean",
    "olive",
    "orange",
    "orbit",
    "paddle",
    "panda",
    "paper",
    "parrot",
    "peach",
    "pebble",
    "pencil",
    "pepper",
    "piano",
    "pillow",
    "planet",
    "pocket",
    "pumpkin",
    "puzzle",
    "rabbit",
    "rainbow",
    "ribbon",
    "river",
    "rocket",
    "saddle",
    "saffron",
    "sailor",
    "sandal",
    "scarf",
    "shadow",
    "silver",
    "spoon",
    "sparrow",
    "spiral",
    "squirrel",
    "stream",
    "sunset",
    "teapot",
    "thunder",
    "ticket",
    "tiger",
    "tomato",
    "train",
    "tulip",
    "turtle",
    "umbrella",
    "valley",
    "velvet",
    "violet",
    "walnut",
    "water",
    "whistle",
    "willow",
    "window",
    "winter",
    "yellow",
    "zebra",
]


def check_database(db: Session) -> None:
    try:
        holds = db.scalar(select(Purpose.holds))
    except ProgrammingError:
        holds = None
    if holds != MADE_UP:
        raise NotDone("This database isn’t marked as made-up, so no made-up family goes into it. Nothing was changed.")


def new_password() -> str:
    return " ".join(secrets.SystemRandom().sample(WORDS, 3))


def show(passwords_made: list[tuple[str, str]]) -> None:
    print("\nSign-in names and passwords. This is the only time they are shown, so write them down:\n")
    for name, password in passwords_made:
        print(f"    {name:<12}{password}")
    print(f"\nThey sign in at {settings.families_origin}")


def show_all(db: Session) -> None:
    found = db.execute(
        select(Parent, Child, ChildSignIn.sign_in_name)
        .join(Child, Child.parent_id == Parent.id)
        .join(ChildSignIn, ChildSignIn.child_id == Child.id)
        .where(Parent.is_test)
        .order_by(Parent.name, ChildSignIn.sign_in_name)
    ).all()
    if not found:
        print("No made-up family is here yet. Make one: python scripts/families.py add")
    for parent, child, name in found:
        ahead = f", {child.days_ahead} days ahead ({today_of(child)})" if child.days_ahead else ""
        print(f"{parent.name:<10}{child.first_name:<10}{name:<14}{child.board} Class {child.class_level}{ahead}")


def add(db: Session) -> None:
    taken = set(db.scalars(select(ChildSignIn.sign_in_name)))
    family = next((f for f in FAMILIES if not taken & {name for _, name in f[1]}), None)
    if not family:
        raise NotDone("Every made-up family is here already. Nothing was changed.")
    parent_name, children = family
    # A person takes longer to answer than the server gives a request, so nothing is
    # held open meanwhile.
    db.rollback()
    names = " and ".join(f"{first} ({name})" for first, name in children)
    sure(f"A made-up family will be added: {parent_name}, with {names}, {BOARD} Class {CLASS_LEVEL}.")
    made = [(first, name, new_password()) for first, name in children]
    hashes = [passwords.keep(db, password) for _, _, password in made]
    parent = Parent(name=parent_name, is_test=True)
    db.add(parent)
    try:
        _write_children(db, parent, made, hashes)
    except IntegrityError:
        raise NotDone("Somebody added this family just now. Nothing was changed by this.") from None
    write(db, None, What.TEST_FAMILY, f"{parent_name}’s Family", after=", ".join(name for _, name in children))
    db.commit()
    show([(name, password) for _, name, password in made])


def _write_children(db: Session, parent: Parent, made: list[tuple[str, str, str]], hashes: list[str]) -> None:
    db.flush()
    now = clock.now()
    for (first, name, _), kept in zip(made, hashes, strict=True):
        child = Child(
            parent_id=parent.id, first_name=first, board=BOARD, class_level=CLASS_LEVEL, opened_at=now, is_test=True
        )
        db.add(child)
        db.flush()
        db.add(ChildSignIn(child_id=child.id, sign_in_name=name, password_hash=kept, changed_at=now))
        db.add_all(
            Consent(child_id=child.id, about=about, said_yes=True, wording=WORDING, adult_by="declared", at=now)
            for about in ("account", "buddy")
        )
        db.flush()


def new_one(db: Session, sign_in_name: str) -> None:
    name = sign_in_name.strip().lower()
    known = db.scalar(select(ChildSignIn.child_id).join(Child).where(ChildSignIn.sign_in_name == name, Child.is_test))
    if not known:
        raise NotDone("No made-up child has that sign-in name. See them all: python scripts/families.py list")
    db.rollback()
    sure(f"{name} gets a new password, and is signed out on every phone.")
    password = new_password()
    kept = passwords.keep(db, password)
    row = lock_sign_in(db, ChildSignIn.child_id == known)
    phones = change_password(db, row, kept)
    write(db, None, What.TEST_PASSWORD, name, after=f"{phones} signed out")
    db.commit()
    show([(name, password)])


def main() -> None:
    reader = argparse.ArgumentParser(description="Made-up families for Krama Home.")
    commands = reader.add_subparsers(dest="command", required=True)
    commands.add_parser("list")
    commands.add_parser("add")
    commands.add_parser("password").add_argument("sign_in_name")
    asked = reader.parse_args()
    with SessionLocal() as db:
        check_database(db)
        if asked.command == "list":
            show_all(db)
        elif asked.command == "add":
            add(db)
        else:
            new_one(db, asked.sign_in_name)


if __name__ == "__main__":
    try:
        main()
    except NotDone as no:
        raise SystemExit(str(no)) from None
    except KeyboardInterrupt:
        raise SystemExit("\nStopped. Nothing was changed.") from None
