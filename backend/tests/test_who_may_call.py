"""Every route says who may call it, and the server holds it to that (F4, F5)."""

import re
import subprocess
import sys

import pytest
from fastapi import APIRouter, Depends, FastAPI

from app.children import current_child, from_home, who_is_here
from app.joining.routes import current_joining
from app.limits import LIMITS, Limit, counter
from app.main import app
from app.staff import Role, from_control, staff_only
from app.who_may_call import ANYONE, ASKS_WHO, AT_THE_DOOR, AT_THE_FAMILIES_DOOR, NoRule, rules
from tests.conftest import said

EVERYBODY = frozenset(Role)
OWNERS = frozenset({Role.OWNER})
REVIEWERS = frozenset({Role.OWNER, Role.ACADEMIC_REVIEWER})
RULES = rules(app)
# Read from the routes. What each should be is written here a second time, by
# hand, so a rule can't be loosened without somebody saying so.
SHOULD_BE = {
    ("GET", "/api/health"): "anyone",
    ("HEAD", "/api/health"): "anyone",
    ("POST", "/api/faults"): "anyone",
    ("POST", "/api/staff/sign-in"): "at the door",
    ("POST", "/api/staff/sign-in/code"): "at the door",
    ("POST", "/api/staff/start"): "at the door",
    ("POST", "/api/staff/start/finish"): "at the door",
    ("GET", "/api/staff/me"): EVERYBODY,
    ("POST", "/api/staff/sign-out"): EVERYBODY,
    ("GET", "/api/staff/devices"): EVERYBODY,
    ("POST", "/api/staff/devices/{device_id}/end"): EVERYBODY,
    ("POST", "/api/staff/password"): EVERYBODY,
    ("POST", "/api/staff/phone"): EVERYBODY,
    ("POST", "/api/staff/phone/finish"): EVERYBODY,
    ("POST", "/api/staff/back-up-codes"): EVERYBODY,
    ("POST", "/api/child/sign-in"): "at the families’ door",
    ("GET", "/api/child/me"): "child",
    ("POST", "/api/child/sign-out"): "child",
    ("GET", "/api/child/choices"): "child",
    ("POST", "/api/child/choices"): "child",
    ("POST", "/api/child/test/skip-ahead"): "child",
    ("POST", "/api/child/test/start-over"): "child",
    ("GET", "/api/join"): "at the families’ door",
    ("POST", "/api/join/start"): "at the families’ door",
    ("POST", "/api/join/new-code"): "joining",
    ("POST", "/api/join/confirm"): "joining",
    ("POST", "/api/join/say"): "joining",
    ("POST", "/api/join/child"): "joining",
    ("POST", "/api/join/finish"): "joining",
    ("POST", "/api/join/leave"): "joining",
    ("GET", "/api/control/joining"): OWNERS,
    ("POST", "/api/control/joining/switch"): OWNERS,
    ("POST", "/api/control/joining/invitations"): OWNERS,
    ("POST", "/api/control/joining/invitations/{invitation_id}/take-back"): OWNERS,
    ("GET", "/api/control/people"): OWNERS,
    ("GET", "/api/control/history"): OWNERS,
    ("GET", "/api/control/faults"): OWNERS,
    ("GET", "/api/control/courses"): REVIEWERS,
    ("GET", "/api/control/courses/file/{load_id}/lists/{name}"): REVIEWERS,
    ("POST", "/api/control/courses/file"): OWNERS,
    ("POST", "/api/control/courses/file/{load_id}/dry-run"): OWNERS,
    ("POST", "/api/control/courses/file/{load_id}/load"): OWNERS,
    ("POST", "/api/control/courses/file/{load_id}/drop"): OWNERS,
    ("GET", "/api/control/courses/chapters/{chapter_id}"): REVIEWERS,
    ("GET", "/api/control/courses/chapters/{chapter_id}/skills/{skill_id}"): REVIEWERS,
    ("POST", "/api/control/courses/chapters/{chapter_id}/skills/{skill_id}/read"): REVIEWERS,
    ("POST", "/api/control/courses/chapters/{chapter_id}/sign-off"): REVIEWERS,
    ("POST", "/api/control/courses/chapters/{chapter_id}/open"): OWNERS,
    ("POST", "/api/control/courses/chapters/{chapter_id}/close"): OWNERS,
    ("POST", "/api/control/courses/questions/{code}/take-back"): REVIEWERS,
    ("POST", "/api/control/courses/questions/{code}/bring-back"): REVIEWERS,
}


def test_every_route_has_the_rule_it_should():
    assert RULES == SHOULD_BE


def open_a_way(path="/api/new", method="GET", needs=(), prefix=None):
    """An app with one more route, for the check to read."""
    more = FastAPI(openapi_url=None)
    more.include_router(app.router)
    router = APIRouter(prefix=prefix or "")
    router.add_api_route(path, lambda: None, methods=[method], dependencies=[Depends(n) for n in needs])
    more.include_router(router)
    return more


def test_a_route_with_no_rule_stops_the_server():
    with pytest.raises(NoRule, match="GET /api/new"):
        rules(open_a_way())
    with pytest.raises(NoRule, match="GET /api/control/new"):
        rules(open_a_way("/new", prefix="/api/control"))
    # Coming from Control's address is not the same as being signed in.
    with pytest.raises(NoRule):
        rules(open_a_way(needs=[from_control]))
    assert rules(open_a_way(needs=[staff_only(Role.OWNER)]))[("GET", "/api/new")] == OWNERS


def test_a_child_s_route_says_which_child_its_page_is_for_or_the_server_stops():
    """Only the call that asks who is here may leave it out (W6)."""
    assert rules(open_a_way(needs=[current_child]))[("GET", "/api/new")] == "child"
    with pytest.raises(NoRule, match="compare the child"):
        rules(open_a_way(needs=[who_is_here]))
    # Coming from the families' address is not the same as being signed in.
    with pytest.raises(NoRule):
        rules(open_a_way(needs=[from_home]))
    with pytest.raises(NoRule):
        rules(open_a_way(needs=[current_child, staff_only(Role.OWNER)]))


def test_a_child_s_route_that_takes_a_number_stops_the_server():
    """Until one shared function says whose record a number is (F2, F3)."""
    with pytest.raises(NoRule, match="whose record"):
        rules(open_a_way("/api/child/proof/{number}", needs=[current_child]))


def test_a_step_of_joining_finds_it_by_the_cookie_alone():
    """F1. One that takes a number could be somebody else's."""
    assert rules(open_a_way(needs=[current_joining]))[("GET", "/api/new")] == "joining"
    with pytest.raises(NoRule, match="whose record"):
        rules(open_a_way("/api/join/{number}", needs=[current_joining]))
    with pytest.raises(NoRule):
        rules(open_a_way(needs=[current_joining, current_child]))


def test_the_families_door_is_only_for_the_families_address():
    more = FastAPI(openapi_url=None)
    more.add_api_route("/api/child/sign-in", lambda: None, methods=["POST"], dependencies=[Depends(from_control)])
    with pytest.raises(NoRule):
        rules(more)


def test_an_owner_may_do_whatever_any_role_may():
    for role in Role:
        assert staff_only(role).may == {role, Role.OWNER}


def test_a_page_that_lists_the_routes_stops_the_server():
    with pytest.raises(NoRule, match="openapi"):
        rules(FastAPI())


def test_two_rules_for_one_route_are_none():
    """Which one holds would depend on which one is read first."""
    with pytest.raises(NoRule):
        rules(open_a_way(needs=[staff_only(Role.OWNER), staff_only(Role.MESSAGE_READER)]))


def test_a_door_that_forgets_where_it_is_asked_from_stops_the_server():
    more = FastAPI(openapi_url=None)
    more.add_api_route("/api/staff/sign-in", lambda: None, methods=["POST"])
    with pytest.raises(NoRule):
        rules(more)


def test_the_check_is_made_when_the_server_starts():
    """Not only here: a version with a route nobody guards never goes live."""
    start = (
        "import tests.conftest\nfrom app import control\n"
        "control.router.add_api_route('/open', lambda: None)\nimport app.who_may_call as w\nimport sys\n"
        "del sys.modules['app.main']\nimport app.main"
    )
    got = subprocess.run([sys.executable, "-c", start], capture_output=True, text=True, check=False)
    assert got.returncode == 1 and "GET /api/control/open doesn’t say" in got.stderr


def test_the_open_ones_are_few():
    assert len(ANYONE) == 3 and len(AT_THE_DOOR) == 4
    assert len(AT_THE_FAMILIES_DOOR) == 3 and len(ASKS_WHO) == 1


@pytest.fixture
def one_of_each(add_person, monkeypatch):
    for name in LIMITS:
        monkeypatch.setitem(LIMITS, name, Limit(10_000, 60))
    people = {role: add_person(role.value.replace(" ", "."), role) for role in Role}
    for person in people.values():
        person.set_up()
    return people


def an_address(path: str) -> str:
    """The route with nothing real in it."""
    return re.sub(
        r"\{(\w+)\}", lambda part: "1" if part[1].endswith(("load_id", "chapter_id", "skill_id")) else "none", path
    )


def test_every_staff_route_is_refused_to_each_wrong_role_and_open_to_each_right_one(one_of_each):
    asked = 0
    for (method, path), may in RULES.items():
        if isinstance(may, str) or path.endswith("sign-out"):
            continue
        for role, person in one_of_each.items():
            got = person.browser.request(method, an_address(path), json={})
            if role in may:
                # 400: what was sent isn't a file.
                assert got.status_code in (200, 404, 422) or said(got, 400, "FILE_NOT_OURS"), (path, role, got.text)
            else:
                said(got, 403, "NOT_YOURS")
            asked += 1
        nobody = person.another()
        said(nobody.request(method, an_address(path), json={}), 401, "SIGNED_OUT")
    # Every route of Krama's side but the doors and signing out, once for each role.
    assert asked == 3 * (sum(not isinstance(may, str) for may in RULES.values()) - 1) == 84


def test_a_person_with_two_roles_may_do_what_either_may(add_person):
    both = add_person("two.hats", Role.MESSAGE_READER, Role.OWNER)
    both.set_up()
    assert both.browser.get("/api/control/people").status_code == 200


def test_every_route_that_takes_a_secret_has_its_own_limit(add_person, monkeypatch):
    """R4. Read from the routes: everything Krama's side is sent, but two."""
    person = add_person()
    person.set_up()
    for name in ("staff sign-in", "staff security"):
        monkeypatch.setitem(LIMITS, name, Limit(1, 60))
    takes = [p for (m, p) in RULES if m == "POST" and p.startswith("/api/staff")]
    takes = [p for p in takes if not p.endswith(("sign-out", "/end"))]
    assert len(takes) == 8
    for path in takes:
        counter.forget()
        assert person.browser.post(path, json={}).status_code == 422, path
        said(person.browser.post(path, json={}), 429, "TOO_FAST")
