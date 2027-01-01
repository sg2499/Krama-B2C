"""What the joining pages ask: five steps, and the account at the end of them.

Until the account opens there is no child, no parent and no sign-in, only a
joining. Everything after the first step finds it by the cookie and by nothing
the page says (F1).

Finishing writes the parent, the child, both answers, the sign-in and the used
invitation together, or nothing (D3).
"""

import re
import secrets
import unicodedata
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import child_routes, children, clock, keys, outbox, passwords, tries
from app.children import Child, ChildSignIn, Consent, Parent, from_home
from app.config import EMAIL
from app.database import get_db
from app.errors import refuse
from app.joining import codes, wording
from app.joining.codes import JOINING
from app.joining.gate import CLASSES, Gate, gate, may_write_to
from app.joining.tables import LASTS, NAMES_AT_MOST, Code, Invitation, Joining, new_id
from app.limits import limited
from app.network import network_of
from app.two_step import plain

COOKIE = "__Host-kh_join"
NAME_AT_MOST = 60
# Two parts nobody would mind, for when a name is taken.
_KIND_WORDS = ("kite", "river", "lake", "star", "moon", "leaf", "cloud", "pearl", "maple", "lotus", "comet", "coral")

router = APIRouter(prefix="/api/join", dependencies=[Depends(from_home), Depends(limited("joining"))])


class Sent(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class You(Sent):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=1, max_length=300)
    invitation: str | None = Field(default=None, max_length=60)


class SixFigures(Sent):
    code: str = Field(pattern=r"^[0-9]{6}$")


class Say(Sent):
    wording: str = Field(max_length=40)
    # There is no joining without it, so there is no "no" to send.
    account: Literal[True]
    buddy: bool


class YourChild(Sent):
    firstName: str = Field(min_length=1, max_length=200)
    board: str = Field(max_length=20)
    classLevel: str = Field(max_length=10)


class TheirSignIn(Sent):
    signInName: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=1000)


# --- what is typed ----------------------------------------------------------------


def _a_name(typed: str) -> str:
    """Letters in any script, with a space, dot, dash or the two marks between them."""
    name = " ".join(unicodedata.normalize("NFC", typed).split())
    kinds = [unicodedata.category(c)[0] for c in name]
    if (
        not 1 <= len(name) <= NAME_AT_MOST
        or kinds[0] != "L"
        or any(kind not in "LM" and c not in " .'’-" for c, kind in zip(name, kinds, strict=True))
    ):
        refuse("NAME_ODD")
    return name


def _an_email(typed: str) -> str:
    email = typed.strip().lower()
    if len(email) > 254 or not EMAIL.fullmatch(email):
        refuse("EMAIL_ODD")
    return email


def _a_sign_in_name(typed: str) -> str:
    name = typed.strip().lower()
    if not 4 <= len(name) <= 20 or not re.fullmatch(children.SIGN_IN_NAME, name):
        refuse("SIGN_IN_NAME_ODD")
    return name


# --- whose joining this is ---------------------------------------------------------


def _mark(token: str) -> str:
    return keys.mark("joining", token)


def _find(db: Session, request: Request) -> Joining | None:
    """The joining of this browser, if it is less than a day old. Its row is held
    until the caller commits, so two presses come one after the other."""
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    return db.scalar(
        select(Joining)
        .where(Joining.cookie_mark == _mark(token), Joining.started_at > clock.now() - LASTS)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def a_joining(request: Request, db: Session = Depends(get_db)) -> Joining:
    """For leaving, which is allowed even when joining is closed."""
    from_home(request)
    return _find(db, request) or refuse("JOINING_GONE")


def current_joining(joining: Joining = Depends(a_joining), db: Session = Depends(get_db)) -> Joining:
    """For every step after the first. Closed is closed for somebody halfway too. A
    joining that is finished needs no door: its account is there."""
    if not joining.finished_at and gate(db) is Gate.CLOSED:
        refuse("JOINING_CLOSED")
    return joining


HALFWAY = "joining"
a_joining.may = HALFWAY  # type: ignore[attr-defined]


def _again(db: Session, joining_id: str) -> Joining:
    """The same one, held again after something was saved in between."""
    found = db.scalar(
        select(Joining).where(Joining.id == joining_id).with_for_update().execution_options(populate_existing=True)
    )
    return found or refuse("JOINING_GONE")


def _typed(joining: Joining) -> dict[str, Any]:
    return keys.open_contact("typed", joining.typed) if joining.typed else {}


def _unfinished(joining: Joining) -> None:
    if joining.finished_at:
        refuse("JOINED_ALREADY")


def _has_said(joining: Joining) -> bool:
    """To today's words. A yes to older ones is not a yes to these."""
    return joining.said_at is not None and joining.wording == wording.CURRENT


def _state(db: Session, joining: Joining | None) -> dict[str, Any]:
    """Everything a page needs to draw any step, so a reload goes on from there."""
    now = gate(db)
    so_far = None
    if joining and joining.finished_at:
        so_far = {"finished": True}
    elif joining and now is not Gate.CLOSED:
        typed = _typed(joining)
        so_far = {
            "finished": False,
            "name": typed["name"],
            "email": typed["email"],
            "confirmed": joining.confirmed_at is not None,
            "said": {"buddy": joining.buddy} if _has_said(joining) else None,
            "child": typed.get("child"),
        }
    return {
        "gate": now,
        "classes": [{"board": board, "classLevel": level} for board, level in CLASSES],
        "wording": wording.NOW,
        "joining": so_far,
    }


# --- the steps --------------------------------------------------------------------


@router.get("")
def read(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    return _state(db, _find(db, request))


def _check_invitation(db: Session, request: Request, typed: str | None) -> str | None:
    """Before anything is written, sent or given. It is used up only when the account
    opens, so a parent who stops halfway still has it."""
    if gate(db) is not Gate.INVITED:
        return None
    if not (typed or "").strip():
        refuse("INVITATION_NEEDED")
    network = network_of(request)
    wait = tries.wait_for(db, "invitation", "anybody", network)
    if wait:
        refuse("TOO_MANY_INVITATIONS", retry_after=wait)
    found = db.scalar(
        select(Invitation.id).where(
            Invitation.code_mark == keys.mark("invitation", plain(typed)),
            Invitation.ends_at > clock.now(),
            *_unused(),
        )
    )
    if not found:
        refuse("INVITATION_WRONG")
    tries.give_back(db, "invitation", "anybody", network)
    db.commit()
    return found


def _unused():
    return (Invitation.used_at.is_(None), Invitation.taken_back_at.is_(None))


def _count_an_email(db: Session, email_mark: str, network: str) -> None:
    for kind, who, where in (
        ("emailed code by network", "anybody", network),
        ("emailed code", email_mark, tries.EVERYWHERE),
        ("emailed code in a day", email_mark, tries.EVERYWHERE),
    ):
        wait = tries.wait_for(db, kind, who, where)
        if wait:
            refuse("TOO_MANY_EMAILS", retry_after=wait)


def _send_a_code(db: Session, joining: Joining, email: str) -> None:
    """The code is not in the subject, nor in the first line: a locked phone shows
    both, and a child may be holding it."""
    code = codes.new_one(db, JOINING, joining.id, joining.email_mark)
    outbox.put(
        db,
        outbox.CODE,
        email,
        "Your code for Krama Home",
        "Somebody is opening a child’s account on Krama Home with this email address. "
        "If it is you, type this code on the page you have open:\n\n"
        f"{code}\n\n"
        "It works once, for 10 minutes. Krama will never ask you for it.\n\n"
        "If it wasn’t you, you can leave this email alone. Nothing opens without the code.\n",
        codes.LASTS,
    )


@router.post("/start")
def start(sent: You, request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    """The parent's own name and email, and a code to it. Pressed twice, it sends one."""
    if gate(db) is Gate.CLOSED:
        refuse("JOINING_CLOSED")
    mine_id = invitation = had = confirmed = None
    used_up = False
    mine = _find(db, request)
    if mine and not mine.finished_at:
        mine_id, invitation, had, confirmed = mine.id, mine.invitation_id, mine.email_mark, mine.confirmed_at
        used_up = mine.names_tried >= NAMES_AT_MOST
    db.rollback()
    if not invitation or sent.invitation:
        invitation = _check_invitation(db, request, sent.invitation)
    name, email = _a_name(sent.name), _an_email(sent.email)
    if not may_write_to(db, email):
        refuse("EMAIL_NOT_LISTED")
    mark = keys.contact_mark(email)
    needs_one = had != mark or used_up or (not confirmed and not codes.just_sent(db, JOINING, mine_id, mark))
    db.rollback()
    if needs_one:
        _count_an_email(db, mark, network_of(request))
    if mine_id:
        joining = _again(db, mine_id)
        _unfinished(joining)
        typed = _typed(joining)
    else:
        token, typed = secrets.token_urlsafe(32), {}
        joining = Joining(cookie_mark=_mark(token), started_at=clock.now())
        response.set_cookie(
            COOKIE, token, max_age=int(LASTS.total_seconds()), path="/", secure=True, httponly=True, samesite="lax"
        )
        db.add(joining)
    if joining.email_mark != mark or used_up:
        # Another address is another person, until it says otherwise. And ten more names
        # are for somebody who has confirmed an email once more.
        typed, joining.names_tried = {}, 0
        joining.confirmed_at = joining.wording = joining.buddy = joining.said_at = None
    joining.invitation_id, joining.email_mark = invitation, mark
    joining.typed = keys.seal_contact("typed", {**typed, "name": name, "email": email})
    db.flush()
    if needs_one and not joining.confirmed_at:
        _send_a_code(db, joining, email)
    db.commit()
    outbox.wake()
    return _state(db, joining)


@router.post("/new-code")
def new_code(
    request: Request, joining: Joining = Depends(current_joining), db: Session = Depends(get_db)
) -> dict[str, Any]:
    _unfinished(joining)
    if joining.confirmed_at:
        return _state(db, joining)
    joining_id, mark = joining.id, joining.email_mark
    wait = codes.just_sent(db, JOINING, joining_id, mark)
    if wait:
        refuse("CODE_JUST_SENT", retry_after=wait)
    _count_an_email(db, mark, network_of(request))
    joining = _again(db, joining_id)
    _unfinished(joining)
    if not joining.confirmed_at:
        _send_a_code(db, joining, _typed(joining)["email"])
    db.commit()
    outbox.wake()
    return _state(db, joining)


@router.post("/confirm")
def confirm(
    sent: SixFigures, joining: Joining = Depends(current_joining), db: Session = Depends(get_db)
) -> dict[str, Any]:
    _unfinished(joining)
    if joining.confirmed_at:
        return _state(db, joining)
    joining_id = joining.id
    tried = codes.try_one(db, JOINING, joining_id, sent.code)
    joining = _again(db, joining_id)
    _unfinished(joining)
    # The other of two presses was first.
    if joining.confirmed_at:
        return _state(db, joining)
    if not tried or (not tried.right and not tried.left):
        refuse("JOIN_CODE_OVER")
    if not tried.right:
        few = tried.left <= 2
        refuse("JOIN_CODE_NEARLY_OVER" if few else "JOIN_CODE_WRONG", left="1 try" if tried.left == 1 else "2 tries")
    if tried.sent_to != joining.email_mark or not codes.use(db, JOINING, joining_id, tried):
        refuse("JOIN_CODE_OVER")
    joining.confirmed_at = clock.now()
    db.commit()
    return _state(db, joining)


@router.post("/say")
def say(sent: Say, joining: Joining = Depends(current_joining), db: Session = Depends(get_db)) -> dict[str, Any]:
    """What the parent agrees to, with the very words they were shown."""
    _unfinished(joining)
    if not joining.confirmed_at:
        refuse("STEP_BEFORE")
    if sent.wording != wording.CURRENT:
        refuse("WORDING_CHANGED")
    joining.wording, joining.buddy, joining.said_at = sent.wording, sent.buddy, clock.now()
    db.commit()
    return _state(db, joining)


@router.post("/child")
def about_the_child(
    sent: YourChild, joining: Joining = Depends(current_joining), db: Session = Depends(get_db)
) -> dict[str, Any]:
    """Nothing about a child is taken before the parent has agreed to it."""
    _unfinished(joining)
    if not joining.confirmed_at or not _has_said(joining):
        refuse("STEP_BEFORE")
    if (sent.board, sent.classLevel) not in CLASSES:
        refuse("CLASS_CLOSED")
    child = {"firstName": _a_name(sent.firstName), "board": sent.board, "classLevel": sent.classLevel}
    joining.typed = keys.seal_contact("typed", {**_typed(joining), "child": child})
    db.commit()
    return _state(db, joining)


# --- the account opens ------------------------------------------------------------


def _ready(joining: Joining) -> dict[str, Any]:
    typed = _typed(joining)
    if not joining.confirmed_at or not _has_said(joining) or "child" not in typed:
        refuse("STEP_BEFORE")
    return typed


def _free_names(db: Session, first_name: str) -> str:
    """Three that nobody has now, from the child's name where it has English letters."""
    letters = unicodedata.normalize("NFD", first_name.split()[0]).encode("ascii", "ignore").decode().lower()
    base = re.sub(r"[^a-z]", "", letters)[:12] or "star"
    order = secrets.SystemRandom()
    names = [f"{base}.{word}" for word in order.sample(_KIND_WORDS, len(_KIND_WORDS))]
    names += [f"{base}.{order.choice(_KIND_WORDS)}{order.randrange(10, 99)}" for _ in range(6)]
    taken = set(db.scalars(select(ChildSignIn.sign_in_name).where(ChildSignIn.sign_in_name.in_(names))))
    return ", ".join([name for name in names if name not in taken][:3])


def _check_password(password: str, first_name: str, sign_in_name: str) -> None:
    wrong = passwords.problem_with_a_child_s(password, first_name, sign_in_name)
    if wrong:
        refuse(wrong)


def _count_a_name(db: Session, joining_id: str) -> None:
    """Saying "taken" tells which names are somebody's, so it is said only so often."""
    counted = db.execute(
        update(Joining)
        .where(Joining.id == joining_id, Joining.names_tried < NAMES_AT_MOST)
        .values(names_tried=Joining.names_tried + 1)
    ).rowcount
    db.commit()
    if not counted:
        refuse("TOO_MANY_NAMES")


def _is_taken(db: Session, name: str) -> bool:
    return db.scalar(select(ChildSignIn.child_id).where(ChildSignIn.sign_in_name == name)) is not None


def _the_parent(db: Session, joining: Joining, typed: dict[str, Any], is_test: bool) -> str:
    """The one who has this confirmed email, or a new one. Of two at once, one."""
    db.execute(
        insert(Parent)
        .values(
            id=new_id(),
            name=typed["name"],
            is_test=is_test,
            email_sealed=keys.seal_contact("email", typed["email"]),
            email_mark=joining.email_mark,
            confirmed_at=joining.confirmed_at,
        )
        .on_conflict_do_nothing(index_elements=["email_mark", "is_test"])
    )
    return db.scalars(select(Parent.id).where(Parent.email_mark == joining.email_mark, Parent.is_test == is_test)).one()


def _spend_invitation(db: Session, joining: Joining) -> None:
    """Here and not before. Of two joinings with one invitation, one opens a child."""
    now = gate(db)
    if now is Gate.INVITED and not joining.invitation_id:
        refuse("INVITATION_NEEDED")
    if not joining.invitation_id:
        return
    spent = db.execute(
        update(Invitation).where(Invitation.id == joining.invitation_id, *_unused()).values(used_at=clock.now())
    ).rowcount
    if not spent and now is Gate.INVITED:
        refuse("INVITATION_GONE")


@router.post("/finish")
def finish(
    sent: TheirSignIn,
    request: Request,
    response: Response,
    joining: Joining = Depends(current_joining),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    def sign_in_as_usual() -> dict[str, Any]:
        """Pressed again, or a page that never got its answer. The account is there,
        so this is a sign-in like any other, counted like any other."""
        db.rollback()
        again = child_routes.NameAndPassword(signInName=sent.signInName, password=sent.password)
        return child_routes.use_password(again, request, response, db)

    if joining.finished_at:
        return sign_in_as_usual()
    joining_id, child = joining.id, _ready(joining)["child"]
    name = _a_sign_in_name(sent.signInName)
    _check_password(sent.password, child["firstName"], name)
    _count_a_name(db, joining_id)
    if _is_taken(db, name):
        # By the other of two presses, perhaps, and then the account is this one.
        if _again(db, joining_id).finished_at:
            return sign_in_as_usual()
        refuse("SIGN_IN_NAME_TAKEN", free=_free_names(db, child["firstName"]))
    kept = passwords.keep(db, sent.password, family=True)
    # Everything once more, and this time held until all of it is written.
    joining = _again(db, joining_id)
    if joining.finished_at:
        return sign_in_as_usual()
    if gate(db) is Gate.CLOSED:
        refuse("JOINING_CLOSED")
    typed = _ready(joining)
    _check_password(sent.password, typed["child"]["firstName"], name)
    try:
        opened = _open_account(db, joining, typed, name, kept)
    except IntegrityError as error:
        db.rollback()
        if getattr(getattr(error.orig, "diag", None), "constraint_name", None) != "uq_child_sign_ins_sign_in_name":
            raise
        refuse("SIGN_IN_NAME_TAKEN", free=_free_names(db, child["firstName"]))
    children.sign_in(db, opened.id, request, response)
    me = child_routes.about(db, opened)
    db.commit()
    return me


def _open_account(db: Session, joining: Joining, typed: dict[str, Any], name: str, kept: str) -> Child:
    """All of it, in the caller's one step. Made up or real is never asked of anybody:
    it is what this database is for, and the gate has just said which that is."""
    now, child = clock.now(), typed["child"]
    _spend_invitation(db, joining)
    opened = Child(
        parent_id=_the_parent(db, joining, typed, is_test=True),
        first_name=child["firstName"],
        board=child["board"],
        class_level=child["classLevel"],
        opened_at=now,
        is_test=True,
    )
    db.add(opened)
    db.flush()
    db.add(ChildSignIn(child_id=opened.id, sign_in_name=name, password_hash=kept, changed_at=now))
    db.flush()
    answers = (("account", True), ("buddy", joining.buddy))
    db.add_all(
        Consent(
            child_id=opened.id,
            about=about,
            said_yes=yes,
            wording=joining.wording,
            adult_by="declared",
            at=joining.said_at,
        )
        for about, yes in answers
    )
    db.execute(delete(Code).where(Code.purpose == JOINING, Code.whose == joining.id))
    joining.finished_at = now
    joining.typed = joining.email_mark = joining.confirmed_at = joining.invitation_id = None
    joining.wording = joining.buddy = joining.said_at = None
    db.flush()
    return opened


@router.post("/leave", status_code=204)
def leave(response: Response, joining: Joining = Depends(a_joining), db: Session = Depends(get_db)) -> None:
    """Nothing of it stays."""
    db.execute(delete(Code).where(Code.purpose == JOINING, Code.whose == joining.id))
    db.delete(joining)
    db.commit()
    response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")
