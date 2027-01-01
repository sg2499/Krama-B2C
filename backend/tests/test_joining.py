"""Joining, from a parent's name to a child who is signed in (S1, S5, D3, D5, F1)."""

import json
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from hashlib import sha256
from pathlib import Path

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app import children, clock, keys, outbox, passwords
from app.children import Child, ChildSession, ChildSignIn, Consent, Parent
from app.config import settings
from app.database import SessionLocal, owner_engine
from app.joining import codes, gate, routes, wording
from app.joining.routes import COOKIE
from app.joining.tables import Code, Invitation, Joining
from app.limits import LIMITS, TRIES, Limit, counter
from app.main import app
from app.outbox import Message
from app.who_may_call import rules
from tests.a_parent import CHILD, PASSWORD, A_Parent
from tests.conftest import CONTROL, mark_database, said, set_switch

STEPS = {
    "new-code": {},
    "confirm": {"code": "123456"},
    "say": {"wording": wording.CURRENT, "account": True, "buddy": True},
    "child": CHILD,
    "finish": {"signInName": "anaya.k", "password": PASSWORD},
    "leave": {},
}


def count(db, table) -> int:
    db.rollback()
    return db.scalar(select(func.count()).select_from(table))


def nothing_was_written(db) -> bool:
    return not any(count(db, table) for table in (Parent, Child, ChildSignIn, Consent, Joining, Code, Message))


def at_once(how_many, work):
    """All of them at the same instant."""
    start = threading.Barrier(how_many, timeout=30)

    def one(n):
        start.wait()
        return work(n)

    with ThreadPoolExecutor(how_many) as pool:
        return list(pool.map(one, range(how_many)))


# --- all the way --------------------------------------------------------------------


def test_a_parent_joins_and_the_child_is_signed_in_on_that_phone(meera, db):
    started = meera.start(name="  Meera   Rao ", email=" Meera@Example.com ")
    assert started.status_code == 200
    here = started.json()
    assert (here["gate"], here["classes"]) == ("everyone", [{"board": "CBSE", "classLevel": "5"}])
    assert here["joining"] == {
        "finished": False,
        "name": "Meera Rao",
        "email": "meera@example.com",
        "confirmed": False,
        "said": None,
        "child": None,
    }
    assert meera.confirm().json()["joining"]["confirmed"] is True
    assert meera.say(buddy=False).json()["joining"]["said"] == {"buddy": False}
    assert meera.child(firstName=" anaya ").json()["joining"]["child"] == {**CHILD, "firstName": "anaya"}
    got = meera.finish(" Anaya.K ")
    assert got.status_code == 200, got.text
    me = got.json()
    assert (me["firstName"], me["board"], me["classLevel"], me["met"], me["isTest"]) == (
        "anaya",
        "CBSE",
        "5",
        False,
        True,
    )
    assert meera.phone.get("/api/child/me").json() == me

    parent, child = db.scalars(select(Parent)).one(), db.scalars(select(Child)).one()
    assert child.id == me["id"] and child.parent_id == parent.id and parent.name == "Meera Rao"
    assert keys.open_contact("email", parent.email_sealed) == "meera@example.com"
    said_to = db.execute(
        select(Consent.about, Consent.said_yes, Consent.wording, Consent.adult_by).order_by(Consent.id)
    )
    assert said_to.all() == [
        ("account", True, wording.CURRENT, "declared"),
        ("buddy", False, wording.CURRENT, "declared"),
    ]


def test_a_reload_goes_on_from_where_it_was(meera):
    assert meera.has() is None
    meera.start()
    meera.confirm()
    meera.say()
    now = meera.has()
    assert (now["email"], now["confirmed"], now["said"], now["child"]) == (
        "meera@example.com",
        True,
        {"buddy": True},
        None,
    )


def test_nothing_about_a_child_is_taken_before_the_parent_has_agreed(meera, db):
    meera.start()
    said(meera.say(), 409, "STEP_BEFORE")
    said(meera.child(), 409, "STEP_BEFORE")
    meera.confirm()
    said(meera.child(), 409, "STEP_BEFORE")
    said(meera.finish(), 409, "STEP_BEFORE")
    meera.say()
    said(meera.finish(), 409, "STEP_BEFORE")
    assert count(db, Child) == count(db, Parent) == 0


def test_a_no_to_the_account_can_t_be_sent(meera):
    meera.start()
    meera.confirm()
    for sent in ({"account": False}, {"account": "yes"}, {"buddy": None}, {"buddy": "no"}):
        said(meera.say(**sent), 422, "NOT_READ")
    assert meera.has()["said"] is None


def test_a_brother_comes_under_the_same_parent_with_answers_of_his_own(meera, db):
    meera.as_far_as_finish().finish()
    again = A_Parent(meera.inbox, meera.time, name="Meera R")
    meera.time.go(minutes=2)
    again.as_far_as_finish(buddy=False)
    assert again.finish("kabir.k").status_code == 200
    assert count(db, Parent) == 1 and count(db, Child) == 2 and count(db, Consent) == 4
    assert db.scalars(select(Parent.name)).one() == "Meera"
    for person, buddy in ((meera, True), (again, False)):
        assert person.phone.get("/api/child/me").json()["buddy"] is buddy


def test_two_children_of_one_new_parent_at_the_same_instant(meera, db):
    both = [meera.as_far_as_finish()]
    meera.time.go(minutes=1)
    both.append(A_Parent(meera.inbox, meera.time).as_far_as_finish())
    got = at_once(2, lambda n: both[n].finish(f"child.{n}").status_code)
    assert got == [200, 200] and count(db, Parent) == 1 and count(db, Child) == 2


def test_the_buddy_s_answer_is_there_on_another_phone(meera, db):
    """A parent's No is the server's, not one browser's."""
    meera.as_far_as_finish(buddy=False).finish()
    other = meera.another()
    sent = {"signInName": "anaya.k", "password": PASSWORD}
    assert other.post("/api/child/sign-in", json=sent).json()["buddy"] is False
    child_id = db.scalars(select(Child.id)).one()
    db.add(Consent(child_id=child_id, about="buddy", said_yes=True, wording="w", adult_by="declared", at=clock.now()))
    db.commit()
    assert other.get("/api/child/me").json()["buddy"] is True
    with owner_engine.begin() as owner:
        owner.execute(text("delete from consents where about = 'buddy'"))
    assert other.get("/api/child/me").json()["buddy"] is False, "no answer is a no"


def test_two_steps_at_once_lose_nothing_of_each_other(meera, db):
    """A page open twice. The second waits, and adds to what the first one wrote."""
    meera.start()
    meera.confirm()
    meera.say()
    held = db.scalars(select(Joining).with_for_update()).one()
    with ThreadPoolExecutor(1) as pool:
        child = pool.submit(meera.child)
        threading.Event().wait(0.5)
        assert not child.done()
        held.typed = keys.seal_contact("typed", {"name": "Meera Rao", "email": meera.email})
        db.commit()
        now = child.result(10).json()["joining"]
    assert (now["name"], now["child"]) == ("Meera Rao", CHILD)


# --- the code -----------------------------------------------------------------------


def test_the_code_is_not_in_the_subject_or_the_first_line(meera):
    """A locked phone shows both, and a child may be holding it."""
    meera.start()
    [(to, subject, body)] = meera.inbox.came
    assert to == "meera@example.com" and meera.code() not in subject
    first, *rest = body.split("\n\n")
    assert len(first) > 120 and meera.code() not in first and rest[0] == meera.code()
    assert "Meera" not in body + subject


def test_five_wrong_codes_and_the_right_one_no_longer_works(meera):
    meera.start()
    right = meera.code()
    said(meera.confirm(meera.wrong_code()), 400, "JOIN_CODE_WRONG")
    said(meera.confirm(meera.wrong_code()), 400, "JOIN_CODE_WRONG")
    assert "You have 2 tries left." in said(meera.confirm(meera.wrong_code()), 400, "JOIN_CODE_NEARLY_OVER")
    assert "You have 1 try left." in said(meera.confirm(meera.wrong_code()), 400, "JOIN_CODE_NEARLY_OVER")
    said(meera.confirm(meera.wrong_code()), 400, "JOIN_CODE_OVER")
    said(meera.confirm(right), 400, "JOIN_CODE_OVER")
    meera.time.go(minutes=1)
    assert meera.post("new-code").status_code == 200
    outbox.send_one()
    assert meera.confirm().status_code == 200


def test_the_fifth_try_can_be_the_right_one(meera):
    meera.start()
    for _ in range(4):
        meera.confirm(meera.wrong_code())
    assert meera.confirm().status_code == 200


def test_ten_wrong_codes_at_the_same_instant_are_all_counted(meera, monkeypatch, db):
    """S14. Looking first and counting after would look at all ten."""
    meera.start()
    wrong, looked = meera.wrong_code(), []
    real = codes.hmac.compare_digest
    monkeypatch.setattr(codes.hmac, "compare_digest", lambda *a: looked.append(1) or real(*a))
    # Other marks are compared there too, so each of these asks the codes' own function.
    joining_id = db.scalars(select(Joining.id)).one()

    def one(_):
        with SessionLocal() as mine:
            return codes.try_one(mine, codes.JOINING, joining_id, wrong) is not None

    assert sorted(at_once(10, one)) == [False] * 5 + [True] * 5
    assert len(looked) == 5 and db.scalars(select(Code.tries)).one() == 5


def test_one_code_sent_twice_at_once_opens_once(meera, db, monkeypatch):
    meera.start()
    code, used, real = meera.code(), [], codes.use
    monkeypatch.setattr(codes, "use", lambda *a: used.append(real(*a)) or used[-1])
    got = at_once(2, lambda _: meera.confirm(code).status_code)
    # The second press is told that it is done, and nothing was done twice.
    assert got == [200, 200] and used == [True]
    assert db.scalars(select(Code.used_at)).one() is not None


def test_a_code_runs_out_after_ten_minutes(meera):
    meera.start()
    meera.time.go(minutes=10)
    said(meera.confirm(), 400, "JOIN_CODE_OVER")


def test_a_code_is_for_one_purpose_one_person_and_one_address(meera, db):
    meera.start()
    row = db.scalars(select(Code)).one()
    assert row.code_mark == codes._mark("joining", row.whose, meera.code())
    assert row.code_mark != codes._mark("password", row.whose, meera.code())
    assert row.code_mark != codes._mark("joining", "somebody else", meera.code())
    assert codes.try_one(db, "password", row.whose, meera.code()) is None
    # The address is changed after the code was asked for: it proves the old one only.
    db.execute(text("update joinings set email_mark = repeat('0', 64)"))
    db.commit()
    said(meera.confirm(), 400, "JOIN_CODE_OVER")
    assert meera.has()["confirmed"] is False


def test_a_code_that_was_right_once_is_no_code_any_more(meera, db):
    """By the code's own rule, and not only because the joining has moved on."""
    meera.start()
    whose, sent_to = db.execute(select(Code.whose, Code.sent_to)).one()
    tried = codes.try_one(db, codes.JOINING, whose, meera.code())
    assert tried.right and tried.sent_to == sent_to
    assert codes.use(db, codes.JOINING, whose, tried) and not codes.use(db, codes.JOINING, whose, tried)
    db.commit()
    assert codes.try_one(db, codes.JOINING, whose, meera.code()) is None
    # Right when it was typed, and another was sent before it was used.
    code = codes.new_one(db, codes.JOINING, whose, sent_to)
    tried = codes.try_one(db, codes.JOINING, whose, code)
    codes.new_one(db, codes.JOINING, whose, sent_to)
    assert tried.right and not codes.use(db, codes.JOINING, whose, tried)


def test_a_new_code_stops_the_old_one(meera):
    meera.start()
    old = meera.code()
    meera.time.go(seconds=31)
    meera.post("new-code")
    outbox.send_one()
    if meera.code() != old:
        said(meera.confirm(old), 400, "JOIN_CODE_WRONG")
    assert meera.confirm().status_code == 200


def test_pressed_twice_it_sends_one(meera):
    meera.start()
    assert meera.start().status_code == 200
    said(meera.post("new-code"), 429, "CODE_JUST_SENT")
    outbox.send_one()
    assert len(meera.inbox.came) == 1


def test_another_address_has_to_be_confirmed_and_everything_said_again(meera):
    meera.as_far_as_finish()
    got = meera.start(email="farhan@example.com").json()["joining"]
    assert (got["confirmed"], got["said"], got["child"]) == (False, None, None)
    said(meera.finish(), 409, "STEP_BEFORE")


def test_a_name_put_right_keeps_everything_and_sends_nothing(meera):
    meera.as_far_as_finish()
    got = meera.start(name="Meera Rao").json()["joining"]
    assert got["name"] == "Meera Rao" and got["confirmed"] and got["child"] == CHILD
    assert len(meera.inbox.came) == 1


def test_nobody_can_fill_a_stranger_s_inbox(meera):
    """Ten codes a day to one address, from wherever they are asked for."""
    sent = 0
    for n in range(30):
        somebody = A_Parent(meera.inbox, meera.time)
        somebody.phone = meera.another(f"198.51.100.{n}")
        got = somebody.start()
        sent += got.status_code == 200
        if got.status_code != 200:
            assert "about" in said(got, 429, "TOO_MANY_EMAILS")
            assert COOKIE not in somebody.phone.cookies
            meera.time.go(minutes=61)
    assert sent == len(meera.inbox.came) == 10


def test_nor_can_one_network_write_to_everybody(meera, monkeypatch):
    monkeypatch.setitem(TRIES, "emailed code by network", Limit(3, 3600))
    monkeypatch.setattr(routes, "may_write_to", lambda *_: True)
    got = [A_Parent(meera.inbox, meera.time, f"p{n}@example.com").start().status_code for n in range(4)]
    assert got == [200, 200, 200, 429]


# --- who may join -------------------------------------------------------------------


@pytest.mark.parametrize("word", ["closed", "Everyone", "open", ""])
def test_closed_refuses_the_server_and_not_only_the_page(word, meera, db):
    """And so does any word that isn't exactly one of the two that open it."""
    set_switch(word)
    assert meera.phone.get("/api/join").json()["gate"] == "closed"
    said(meera.start(), 403, "JOINING_CLOSED")
    assert nothing_was_written(db) and COOKIE not in meera.phone.cookies


def test_no_switch_at_all_is_closed(joining_open, time, db):
    with owner_engine.begin() as owner:
        owner.execute(text("delete from switches"))
    said(A_Parent(joining_open, time).start(), 403, "JOINING_CLOSED")


def test_closing_it_stops_those_halfway_and_lets_them_leave(meera, db):
    meera.as_far_as_finish()
    set_switch("closed")
    assert meera.has() is None
    for step, sent in STEPS.items():
        if step != "leave":
            said(meera.post(step, **sent), 403, "JOINING_CLOSED")
    assert count(db, Child) == 0
    assert meera.post("leave").status_code == 204 and count(db, Joining) == count(db, Code) == 0


@pytest.mark.parametrize("gone", ["contact_key", "mail"])
def test_without_its_settings_it_is_closed_whatever_the_switch_says(gone, meera, monkeypatch):
    monkeypatch.setattr(gate, "settings", replace(settings, **{gone: None}))
    said(meera.start(), 403, "JOINING_CLOSED")


@pytest.mark.parametrize("holds", ["real", None])
def test_no_real_family_can_join_yet(holds, meera, db):
    """Until there is a way to know that this is an adult, and it isn't ours to choose."""
    mark_database(holds)
    said(meera.start(), 403, "JOINING_CLOSED")
    assert nothing_was_written(db)


def test_in_the_trial_it_writes_only_to_addresses_on_the_list(meera, db):
    said(meera.start(email="somebody.else@example.com"), 400, "EMAIL_NOT_LISTED")
    assert nothing_was_written(db)


# --- by invitation ------------------------------------------------------------------


@pytest.fixture
def invited(meera, owner):
    """Invited Only, and a way to make an invitation as an Owner does."""
    set_switch("invited")

    def make() -> str:
        got = owner.browser.post("/api/control/joining/invitations", json={})
        assert got.status_code == 200, got.text
        return got.json()["code"]

    return make


def test_without_an_invitation_nothing_is_written_sent_or_given(invited, meera, db):
    for sent, code in (({}, "INVITATION_NEEDED"), ({"invitation": " "}, "INVITATION_NEEDED")):
        said(meera.start(**sent), 400, code)
    said(meera.start(invitation="ABCD-EFGH-JKMN-PQRS"), 400, "INVITATION_WRONG")
    assert nothing_was_written(db) and not meera.inbox.came and COOKIE not in meera.phone.cookies


def test_an_invitation_opens_one_child(invited, meera, db):
    code = invited()
    meera.as_far_as_finish(invitation=f" {code.lower().replace('-', ' ')} ")
    assert db.scalars(select(Invitation.used_at)).one() is None, "stopping halfway doesn't use it up"
    assert meera.finish().status_code == 200
    db.rollback()
    assert db.scalars(select(Invitation.used_at)).one() is not None
    # For a brother too, and with an email that is known: nobody is told that it is.
    meera.time.go(minutes=2)
    again = A_Parent(meera.inbox, meera.time)
    said(again.start(invitation=code), 400, "INVITATION_WRONG")
    said(again.start(), 400, "INVITATION_NEEDED")


def test_two_with_one_invitation_at_once_open_one_child(invited, meera, db):
    code = invited()
    both = [meera.as_far_as_finish(invitation=code)]
    meera.time.go(minutes=1)
    both.append(A_Parent(meera.inbox, meera.time, "farhan@example.com").as_far_as_finish(invitation=code))
    got = at_once(2, lambda n: both[n].finish(f"child.{n}"))
    assert sorted(g.status_code for g in got) == [200, 409]
    said(next(g for g in got if g.status_code == 409), 409, "INVITATION_GONE")
    assert count(db, Child) == count(db, Parent) == count(db, ChildSession) == 1


def test_one_that_is_taken_back_or_over_opens_nothing(invited, meera, owner, db):
    back, old = invited(), invited()
    meera.as_far_as_finish(invitation=back)
    [_, first] = owner.browser.get("/api/control/joining").json()["invitations"]
    last = next(i for i in (_, first) if back.endswith(i["endsWith"]))
    assert owner.browser.post(f"/api/control/joining/invitations/{last['id']}/take-back", json={}).status_code == 204
    said(meera.finish(), 409, "INVITATION_GONE")
    assert count(db, Child) == 0
    meera.time.go(hours=14 * 24)
    said(A_Parent(meera.inbox, meera.time).start(invitation=old), 400, "INVITATION_WRONG")


def test_a_name_or_email_put_right_needs_no_invitation_again(invited, meera, db):
    """The page doesn't ask for it twice, and it is still the one that is used."""
    meera.start(invitation=invited())
    assert meera.start(name="Meera Rao").status_code == 200
    meera.email = "farhan@example.com"
    assert meera.start().json()["joining"]["email"] == "farhan@example.com"
    for got in (meera.confirm(), meera.say(), meera.child(), meera.finish()):
        assert got.status_code == 200, got.text
    assert db.scalars(select(Invitation.used_at)).one() is not None


def test_trying_invitations_one_after_another_is_stopped(invited, meera):
    for _ in range(10):
        said(meera.start(invitation="ABCD-EFGH-JKMN-PQRS"), 400, "INVITATION_WRONG")
    said(meera.start(invitation=invited()), 429, "TOO_MANY_INVITATIONS")


def test_somebody_who_began_when_it_was_open_needs_one_now(meera, db):
    meera.as_far_as_finish()
    set_switch("invited")
    said(meera.finish(), 400, "INVITATION_NEEDED")
    assert count(db, Child) == 0


# --- the last step ------------------------------------------------------------------


def test_two_finishes_at_once_make_one_child(meera, db):
    meera.as_far_as_finish()
    got = at_once(2, lambda _: meera.finish().status_code)
    assert got == [200, 200]
    assert count(db, Child) == count(db, Parent) == count(db, ChildSignIn) == 1 and count(db, Consent) == 2


def test_a_second_press_or_the_back_button_finds_the_account(meera, db):
    """The answer to the first may have been lost on the way."""
    first = meera.as_far_as_finish().finish().json()
    assert meera.has() == {"finished": True}
    meera.phone.cookies.delete(children.COOKIE)
    assert meera.finish().json() == first and meera.phone.get("/api/child/me").json() == first
    for step in ("new-code", "confirm", "say", "child"):
        said(meera.post(step, **STEPS[step]), 409, "JOINED_ALREADY")
    assert count(db, Child) == 1


def test_a_finished_joining_is_no_way_in_without_the_password(meera):
    """It stays on the phone for a day, and the child may have signed out."""
    meera.as_far_as_finish().finish()
    meera.phone.cookies.delete(children.COOKIE)
    for _ in range(5):
        said(meera.finish(password="three wrong words"), 400, "SIGN_IN_WRONG")
    said(meera.finish(), 429, "TOO_MANY_PASSWORDS")


def test_what_was_typed_is_gone_once_the_account_is_open(meera, db):
    meera.as_far_as_finish().finish()
    [row] = db.execute(select(*Joining.__table__.columns)).mappings().all()
    assert {name for name, value in row.items() if value is not None} == {
        "id",
        "cookie_mark",
        "started_at",
        "names_tried",
        "finished_at",
    }
    assert count(db, Code) == 0


def test_what_was_typed_is_nowhere_to_be_read(meera, db):
    """D5. The parent's name, the child's first name and the sign-in name are kept in
    the clear once there is an account. Until then, nothing is."""
    meera.start(name="Meenakshi")
    code = meera.code()
    meera.confirm()
    meera.say()
    meera.child(firstName="Anvitha")
    with owner_engine.connect() as look:
        every = " ".join(
            str(look.execute(text(f"select * from {table}")).all())
            for table in ("joinings", "codes", "outbox", "parents", "children", "sign_in_failures", "faults")
        )
    for secret in ("Meenakshi", "meera", "example.com", "Anvitha", code, meera.phone.cookies[COOKIE]):
        assert secret not in every, secret
    meera.finish()
    with owner_engine.connect() as look:
        kept = str(look.execute(text("select * from parents")).all())
    assert "Meenakshi" in kept and "meera" not in kept and PASSWORD not in kept


def test_if_any_part_can_t_be_written_none_of_it_is(meera, db, monkeypatch):
    meera.as_far_as_finish()
    monkeypatch.setattr(children, "sign_in", lambda *_: 1 / 0)
    assert meera.finish().status_code == 500
    assert count(db, Child) == count(db, Parent) == count(db, ChildSignIn) == count(db, Consent) == 0
    monkeypatch.undo()
    assert meera.has()["child"] == CHILD


def test_closing_it_while_the_password_is_worked_on_counts(meera, db, monkeypatch):
    real = passwords.keep

    def slowly(*given, **more):
        set_switch("closed")
        return real(*given, **more)

    monkeypatch.setattr(passwords, "keep", slowly)
    meera.as_far_as_finish()
    said(meera.finish(), 403, "JOINING_CLOSED")
    assert count(db, Child) == 0


def test_what_is_changed_while_the_password_is_worked_on_counts_too(meera, db, monkeypatch):
    """The child's name was changed on another page to one that is in the password."""
    real = passwords.keep

    def slowly(*given, **more):
        assert meera.child(firstName="River").status_code == 200
        return real(*given, **more)

    meera.as_far_as_finish()
    with monkeypatch.context() as slow:
        slow.setattr(passwords, "keep", slowly)
        said(meera.finish(), 400, "CHILD_PASSWORD_NAME")
    assert count(db, Child) == 0
    assert meera.finish(password="paper kite lamps").json()["firstName"] == "River"


def test_the_password_is_worked_on_in_the_families_line(meera, monkeypatch):
    """S4. A crowd that joins never fills Krama's own."""
    lanes, real = [], passwords.keep
    monkeypatch.setattr(passwords, "keep", lambda *a, **k: lanes.append(k) or real(*a, **k))
    meera.as_far_as_finish().finish()
    assert lanes == [{"family": True}]


# --- names and passwords ------------------------------------------------------------


def free_ones(sentence: str) -> list[str]:
    return sentence.split("free: ")[1].rstrip(".").split(", ")


def test_a_name_that_is_taken_comes_with_three_that_are_not(meera, db):
    meera.as_far_as_finish().finish()
    meera.time.go(minutes=2)
    other = A_Parent(meera.inbox, meera.time, "farhan@example.com").as_far_as_finish()
    offered = free_ones(said(other.finish("anaya.k"), 409, "SIGN_IN_NAME_TAKEN"))
    assert len(set(offered)) == 3 and all(name.startswith("anaya.") and len(name) <= 20 for name in offered)
    assert other.finish(offered[0]).status_code == 200


@pytest.mark.parametrize(
    ("first_name", "begins"),
    [("José María", "jose."), ("अनाया", "star."), ("Bartholomew-Christopher", "bartholomewc.")],
)
def test_the_names_offered_can_be_typed_by_anybody(first_name, begins, db):
    offered = routes._free_names(db, first_name).split(", ")
    assert len(offered) == 3
    for name in offered:
        assert name.startswith(begins) and routes._a_sign_in_name(name) == name


def test_taken_is_said_only_after_an_email_is_confirmed_and_ten_times_at_most(meera):
    meera.as_far_as_finish().finish("taken.name")
    meera.time.go(minutes=2)
    other = A_Parent(meera.inbox, meera.time, "farhan@example.com")
    said(other.finish("taken.name"), 409, "JOINING_GONE")
    other.start()
    said(other.finish("taken.name"), 409, "STEP_BEFORE")
    other.confirm()
    other.say()
    other.child()
    for _ in range(10):
        said(other.finish("taken.name"), 409, "SIGN_IN_NAME_TAKEN")
    said(other.finish("free.name"), 429, "TOO_MANY_NAMES")


@pytest.mark.parametrize("email", ["farhan@example.com", "third@example.com"])
def test_after_ten_names_beginning_again_is_a_new_beginning(email, meera, db, monkeypatch):
    """The sentence says to begin again, so it has to work. It costs another code, or
    nobody would need to stop at ten."""
    monkeypatch.setattr(routes, "may_write_to", lambda *_: True)
    monkeypatch.setattr(outbox, "may_write_to", lambda *_: True)
    meera.as_far_as_finish().finish("taken.name")
    meera.time.go(minutes=2)
    other = A_Parent(meera.inbox, meera.time, "farhan@example.com").as_far_as_finish()
    for _ in range(10):
        other.finish("taken.name")
    said(other.finish("free.name"), 429, "TOO_MANY_NAMES")
    other.email = email
    meera.time.go(minutes=1)
    now = other.start().json()["joining"]
    assert (now["confirmed"], now["said"], now["child"]) == (False, None, None)
    for got in (other.confirm(), other.say(), other.child(), other.finish("free.name")):
        assert got.status_code == 200, got.text


def test_two_who_choose_one_name_at_the_same_instant(meera, db):
    both = [meera.as_far_as_finish()]
    meera.time.go(minutes=1)
    both.append(A_Parent(meera.inbox, meera.time, "farhan@example.com").as_far_as_finish())
    got = at_once(2, lambda n: both[n].finish("one.name"))
    assert sorted(g.status_code for g in got) == [200, 409]
    assert len(free_ones(said(next(g for g in got if g.status_code == 409), 409, "SIGN_IN_NAME_TAKEN"))) == 3
    assert count(db, Child) == count(db, Parent) == 1


@pytest.mark.parametrize(
    "name", ["abc", "a" * 21, "7anaya", "anaya.", "an..aya", "anaya r", "anaya_r", "अनाया", "a\x00bcd"]
)
def test_a_sign_in_name_has_one_shape(name, meera, db):
    said(meera.as_far_as_finish().finish(name), 400, "SIGN_IN_NAME_ODD")


EXAMPLES = json.loads((Path(__file__).parent / "child_passwords.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    ("expected", "password"), [(kind, p) for kind, those in EXAMPLES.items() if kind != "about" for p in those]
)
def test_the_password_s_rules_are_the_server_s_too(expected, password):
    """The page is held to the same list (frontend/tests/unit/join.test.mjs)."""
    wrong = passwords.problem_with_a_child_s(password, "Anaya", "anaya.r")
    assert wrong == (None if expected == "good" else expected)


def test_a_password_the_page_would_refuse_is_refused_by_the_server(meera, db):
    meera.as_far_as_finish()
    for kind, those in EXAMPLES.items():
        if kind.isupper():
            said(meera.finish("anaya.r", those[0]), 400, kind)
    assert count(db, Child) == 0


@pytest.mark.parametrize(
    "name", ["", "   ", "M33ra", "Meera!", "<b>Meera</b>", "-Meera", "Meera\u202e", "a" * 61, "Me\x00era"]
)
def test_a_name_is_letters(name, meera, db):
    got = meera.start(name=name)
    said(got, 422, "NOT_READ") if not name else said(got, 400, "NAME_ODD")
    assert nothing_was_written(db)


@pytest.mark.parametrize("name", ["मीरा", "Meera Rao", "O’Brien", "D'Souza", "Anne-Marie", "S. Meera", "মীরা", "José"])
def test_a_name_in_any_script_is_taken(name, meera):
    assert meera.start(name=name).json()["joining"]["name"] == name


@pytest.mark.parametrize(
    "email",
    ["meera", "meera@", "@example.com", "meera@example", "a b@example.com", "meera@example.com\nBcc: x@example.com",
     "meera@example.com,x@example.com", "me..era@example.com", "मीरा@example.com", "<meera@example.com>",
     "a" * 250 + "@example.com"],
)  # fmt: skip
def test_an_email_is_one_address_and_nothing_more(email, meera, db):
    """Anything else could begin another line of the letter, and write to others."""
    said(meera.start(email=email), 400, "EMAIL_ODD")
    assert nothing_was_written(db)


@pytest.mark.parametrize(("board", "level"), [("CBSE", "6"), ("ICSE", "5"), ("cbse", "5"), ("", "")])
def test_only_a_class_that_is_open_can_be_joined(board, level, meera):
    meera.start()
    meera.confirm()
    meera.say()
    said(meera.child(board=board, classLevel=level), 400, "CLASS_CLOSED")


# --- the words ----------------------------------------------------------------------

# A version that has been live is never changed again: it is what a parent said yes
# to. Each has its print here. A new one is added below; no line is ever altered.
PRINTS = {"draft-1": "bea129dd3497b0ef9546c22749672d0faaa57fdeb872c7f83ad2a53827d09cb8"}


def test_no_version_of_the_words_was_ever_changed():
    files = {
        file.stem: sha256(file.read_bytes().replace(b"\r\n", b"\n")).hexdigest()
        for file in Path(wording.__file__).parent.glob("*.json")
    }
    assert files == PRINTS and wording.CURRENT in PRINTS
    for version in files:
        assert wording.read(version)["version"] == version


def test_the_page_draws_the_very_words_that_are_kept(meera, db):
    shown = meera.phone.get("/api/join").json()["wording"]
    assert shown == wording.read(wording.CURRENT)
    assert any("AI company outside India" in fact for fact in shown["buddyFacts"])
    assert not any("mobile" in one["what"] for one in shown["keep"])
    meera.as_far_as_finish().finish()
    assert set(db.scalars(select(Consent.wording))) == {shown["version"]}


def test_a_yes_to_older_words_is_not_a_yes_to_these(meera, monkeypatch, db):
    meera.start()
    meera.confirm()
    said(meera.say(wording="draft-0"), 409, "WORDING_CHANGED")
    meera.say()
    meera.child()
    monkeypatch.setattr(wording, "CURRENT", "draft-2")
    assert meera.has()["said"] is None
    said(meera.finish(), 409, "STEP_BEFORE")
    assert count(db, Child) == 0


# --- whose joining it is ------------------------------------------------------------


@pytest.mark.parametrize("step", STEPS)
def test_every_step_needs_the_cookie_of_a_joining_that_is_there(step, meera, db):
    """With none, a made-up one, and one that was left."""
    said(meera.post(step, **STEPS[step]), 409, "JOINING_GONE")
    meera.phone.cookies.set(COOKIE, "made-up")
    said(meera.post(step, **STEPS[step]), 409, "JOINING_GONE")
    meera.phone.cookies.clear()
    meera.as_far_as_finish()
    kept = meera.phone.cookies[COOKIE]
    assert meera.post("leave").status_code == 204 and COOKIE not in meera.phone.cookies
    meera.phone.cookies.set(COOKIE, kept)
    said(meera.post(step, **STEPS[step]), 409, "JOINING_GONE")
    assert meera.has() is None and count(db, Child) == 0


def test_every_step_is_tried_here():
    asked = {path.rpartition("/")[2] for (_, path), may in rules(app).items() if may == "joining"}
    assert asked == set(STEPS)


def test_somebody_else_s_joining_is_never_touched(meera, db):
    meera.as_far_as_finish()
    before = db.execute(select(*Joining.__table__.columns)).all()
    meera.time.go(minutes=1)
    other = A_Parent(meera.inbox, meera.time, "farhan@example.com")
    other.start()
    assert other.has()["child"] is None and other.has()["email"] == "farhan@example.com"
    for step, sent in STEPS.items():
        other.post(step, **sent)
    db.rollback()
    assert db.execute(select(*Joining.__table__.columns)).all() == before


def test_a_joining_is_over_after_a_day_and_wiped(meera, db):
    meera.as_far_as_finish()
    meera.time.go(hours=23, minutes=58)
    outbox.tidy()
    assert meera.has() and count(db, Joining) == 1
    meera.time.go(minutes=3)
    # Over at once, and not only when the worker has come by.
    said(meera.finish(), 409, "JOINING_GONE")
    outbox.tidy()
    assert count(db, Joining) == count(db, Code) == 0


def test_the_cookie_is_one_no_script_can_read_and_goes_in_a_day(meera):
    parts = {part.strip().lower() for part in meera.start().headers["set-cookie"].split(";")[1:]}
    assert {"httponly", "secure", "samesite=lax", "path=/", "max-age=86400"} <= parts


def test_only_the_families_page_can_ask(meera):
    for method, path in (("GET", "/api/join"), ("POST", "/api/join/start"), ("POST", "/api/join/leave")):
        got = meera.phone.request(method, path, json={}, headers={"Origin": CONTROL})
        assert got.status_code in (403, 422)
        if method == "GET" or path.endswith("leave"):
            said(got, 403, "WRONG_ADDRESS")


def test_joining_has_a_limit_of_its_own(meera, monkeypatch):
    monkeypatch.setitem(LIMITS, "joining", Limit(1, 60))
    for step in ["start", *STEPS]:
        counter.forget()
        meera.post(step)
        said(meera.post(step), 429, "TOO_FAST")


def test_the_database_keeps_one_parent_for_one_email(meera, db):
    meera.as_far_as_finish().finish()
    with pytest.raises(IntegrityError, match="uq_parents_email_mark_is_test"), owner_engine.begin() as owner:
        owner.execute(
            text(
                "insert into parents (id, name, is_test, email_sealed, email_mark, confirmed_at) "
                "select 'x', name, is_test, email_sealed, email_mark, confirmed_at from parents"
            )
        )


# --- the keys -----------------------------------------------------------------------


def test_what_is_sealed_says_which_key_and_needs_it(monkeypatch):
    sealed = keys.seal_contact("email", "meera@example.com")
    assert sealed.startswith("1:") and "meera" not in sealed
    assert keys.open_contact("email", sealed) == "meera@example.com"
    for purpose, wrong in (
        ("typed", sealed),
        ("email", "2" + sealed[1:]),
        ("email", sealed[:-4] + "AAAA"),
        ("email", "x"),
    ):
        with pytest.raises(RuntimeError, match="can't be read") as error:
            keys.open_contact(purpose, wrong)
        assert "meera" not in str(error.value)
    mark = keys.contact_mark("meera@example.com")
    monkeypatch.setattr(keys, "settings", replace(settings, contact_key="another key altogether, 0123456789"))
    assert keys.contact_mark("meera@example.com") != mark
    monkeypatch.setattr(keys, "settings", replace(settings, secret_key="another key altogether, 0123456789"))
    assert keys.contact_mark("meera@example.com") == mark, "a new SECRET_KEY loses no parent"
