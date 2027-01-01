"""The Joining page of Krama Control: an Owner's switch and invitations."""

from dataclasses import replace
from time import sleep

import pytest
from sqlalchemy import select, text

from app import outbox
from app.config import settings
from app.control_log import ControlLog
from app.database import owner_engine
from app.joining import control_routes, gate
from app.joining.tables import Invitation
from tests.a_parent import REFUSED, A_Parent
from tests.conftest import mark_database, said, set_switch
from tests.test_joining import at_once

PAGE = "/api/control/joining"
WHY = "The trial begins today"


@pytest.fixture
def desk(owner):
    mark_database("made-up")
    return owner.browser


def turn(desk, seen, to, why=WHY):
    return desk.post(f"{PAGE}/switch", json={"seen": seen, "to": to, "why": why})


def lines(db, *kinds):
    db.rollback()
    found = select(ControlLog.what, ControlLog.about, ControlLog.before, ControlLog.after, ControlLog.reason)
    return db.execute(found.where(ControlLog.what.in_(kinds)).order_by(ControlLog.id)).all()


def test_it_starts_closed_and_says_what_is_there(desk):
    assert desk.get(PAGE).json() == {"switchedTo": "closed", "missing": [], "invitations": [], "notDelivered": []}


def test_an_owner_opens_and_closes_it_and_change_history_keeps_both(desk, db, home):
    assert turn(desk, "closed", "invited").status_code == 204
    assert desk.get(PAGE).json()["switchedTo"] == home.get("/api/join").json()["gate"] == "invited"
    assert turn(desk, "invited", "closed", "  Too many\nat once  ").status_code == 204
    assert home.get("/api/join").json()["gate"] == "closed"
    assert lines(db, "Joining Changed") == [
        ("Joining Changed", "Joining", "Closed", "Invited Only", WHY),
        ("Joining Changed", "Joining", "Invited Only", "Closed", "Too many at once"),
    ]


def test_a_reason_is_needed_and_an_old_page_changes_nothing(desk, db):
    said(turn(desk, "closed", "everyone", "ok"), 400, "REASON_SHORT")
    said(turn(desk, "invited", "everyone"), 409, "SEEN_CHANGED")
    said(turn(desk, "closed", "closed"), 409, "SWITCH_SAME")
    said(turn(desk, "closed", "open"), 422, "NOT_READ")
    assert desk.get(PAGE).json()["switchedTo"] == "closed" and not lines(db, "Joining Changed")


def test_two_owners_at_once_change_it_once(desk, db, monkeypatch):
    set_switch("closed")
    real = gate.missing
    # Long enough for the other to get as far as looking.
    monkeypatch.setattr(control_routes, "missing", lambda d: sleep(0.3) or real(d))
    got = at_once(2, lambda _: turn(desk, "closed", "invited").status_code)
    assert sorted(got) == [204, 409] and len(lines(db, "Joining Changed")) == 1


@pytest.mark.parametrize(
    ("setting", "holds", "missing"),
    [
        ("contact_key", "made-up", ["key"]),
        ("mail", "made-up", ["email"]),
        (None, "real", ["adult"]),
        (None, None, ["adult"]),
    ],
)
def test_it_can_t_be_opened_before_everything_is_there(setting, holds, missing, desk, monkeypatch):
    mark_database(holds)
    if setting:
        monkeypatch.setattr(gate, "settings", replace(settings, **{setting: None}))
    assert desk.get(PAGE).json()["missing"] == missing
    said(turn(desk, "closed", "invited"), 409, "JOINING_NOT_READY")
    # Closing it is always possible.
    set_switch("everyone")
    assert turn(desk, "everyone", "closed").status_code == 204


def test_an_invitation_is_shown_once_and_never_kept(desk, db):
    got = desk.post(f"{PAGE}/invitations", json={}).json()
    code = got["code"]
    assert len(code.replace("-", "")) == 16 and got["state"] == "waiting" and code.endswith(got["endsWith"])
    [listed] = desk.get(PAGE).json()["invitations"]
    assert listed == {name: value for name, value in got.items() if name != "code"}
    with owner_engine.connect() as look:
        kept = "".join(str(look.execute(text(f"select * from {t}")).all()) for t in ("invitations", "control_log"))
    assert code not in kept and code.replace("-", "") not in kept
    assert lines(db, "Invitation Made") == [("Invitation Made", f"Invitation Ending {code[-4:]}", "", "", "")]


def test_taking_one_back(desk, db):
    one = desk.post(f"{PAGE}/invitations", json={}).json()["id"]
    back = f"{PAGE}/invitations/{one}/take-back"
    assert desk.post(back, json={}).status_code == 204
    said(desk.post(back, json={}), 409, "INVITATION_OVER")
    said(desk.post(f"{PAGE}/invitations/nobody/take-back", json={}), 404, "NOT_FOUND")
    assert [i["state"] for i in desk.get(PAGE).json()["invitations"]] == ["taken back"]
    assert len(lines(db, "Invitation Taken Back")) == 1


def test_one_that_is_used_or_over_says_so(desk, db, meera, time):
    set_switch("invited")
    code = desk.post(f"{PAGE}/invitations", json={}).json()["code"]
    meera.as_far_as_finish(invitation=code).finish()
    other = desk.post(f"{PAGE}/invitations", json={}).json()["id"]
    used = db.scalars(select(Invitation.id).where(Invitation.id != other)).one()
    said(desk.post(f"{PAGE}/invitations/{used}/take-back", json={}), 409, "INVITATION_OVER")
    with owner_engine.begin() as owner:
        owner.execute(text("update invitations set ends_at = made_at where used_at is null"))
    assert {i["state"] for i in desk.get(PAGE).json()["invitations"]} == {"used", "over"}


def test_a_message_that_didn_t_arrive_is_shown_without_who_it_was_for(desk, joining_open, time):
    joining_open.answer = REFUSED("550")
    A_Parent(joining_open, time).start()
    joining_open.answer = None
    A_Parent(joining_open, time, "farhan@example.com").start()
    assert outbox.NOT_DELIVERED == ("refused", "too late", "not allowed", "not known")
    page = desk.get(PAGE)
    [lost] = page.json()["notDelivered"]
    assert (lost["kind"], lost["state"], lost["why"]) == ("code", "refused", "550") and "@" not in page.text


def test_changes_have_a_limit_of_their_own(desk, monkeypatch):
    from app.limits import LIMITS, Limit, counter

    monkeypatch.setitem(LIMITS, "course change", Limit(1, 60))
    for path in (f"{PAGE}/switch", f"{PAGE}/invitations", f"{PAGE}/invitations/x/take-back"):
        counter.forget()
        desk.post(path, json={})
        said(desk.post(path, json={}), 429, "TOO_FAST")
