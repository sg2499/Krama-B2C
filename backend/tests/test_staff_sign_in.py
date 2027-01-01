"""Signing in to Krama Control, by every way in and every way it can go wrong."""

import json
import logging
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import select, text

from app import keys, passwords, tries, two_step
from app.control_log import ControlLog
from app.database import SessionLocal
from app.limits import LIMITS, TRIES, Limit
from app.staff import COOKIE, Role, Staff, StaffCode, StaffSession
from app.staff_sign_in import make_start_code
from tests.conftest import FAMILIES, PASSWORD, mark_database, said

NEW = "eleven paper boats float"
ELSEWHERE = "198.51.100.4"


@pytest.fixture(autouse=True)
def no_hurry(monkeypatch):
    """The limits by the minute have tests of their own. Time stands still here."""
    for name in ("everything", "staff sign-in", "staff security"):
        monkeypatch.setitem(LIMITS, name, Limit(10_000, 60))


def history(db):
    return [(e.who, e.what, e.about, e.before, e.after) for e in db.scalars(select(ControlLog).order_by(ControlLog.id))]


# --- the way in -------------------------------------------------------------------


def test_a_start_code_a_password_and_a_phone_and_then_in(add_person, db):
    nila = add_person()
    done = nila.set_up()
    assert len(set(nila.back_up)) == 10
    me = nila.browser.get("/api/staff/me").json()
    assert me == done.json()["me"]
    assert (me["name"], me["signInName"], me["roles"], me["backUpCodesLeft"]) == ("Nila", "nila", ["owner"], 10)
    assert (me["idleInSeconds"], me["idleAfterSeconds"], me["endsInSeconds"]) == (1800, 1800, 43200)
    assert history(db) == [
        ("Krama’s server", "Person Added", "Nila", "", ""),
        ("Nila", "Sign-In Set Up", "Nila", "", ""),
    ]
    # And again the ordinary way, on another browser.
    second = nila.another()
    assert not nila.is_in(second)
    assert nila.sign_in(second).status_code == 200 and nila.is_in(second)
    assert len(history(db)) == 2, "an ordinary sign-in is no change"


def test_the_cookie_can_be_read_by_no_page_and_sent_nowhere_else(owner):
    given = owner.sign_in(owner.another()).headers["set-cookie"]
    name, _, rest = given.partition("=")
    token, *how = rest.split("; ")
    assert name == COOKIE == "__Host-kh_staff" and len(token) >= 43
    assert {h.lower() for h in how} == {"httponly", "path=/", "samesite=lax", "secure"}, "and no Domain"
    with SessionLocal() as db:
        kept = db.execute(text("select staff_sessions::text from staff_sessions")).scalars().all()
        assert len(kept) == 2 and not any(token in row for row in kept)


def test_nothing_that_opens_a_door_is_kept_as_it_is(owner, db):
    everything = "\n".join(
        str(row)
        for table in ("staff", "staff_codes", "staff_sessions", "sign_in_failures", "control_log")
        for row in db.execute(text(f"select {table}::text from {table}")).scalars()
    )
    for secret in [PASSWORD, owner.secret, owner.start_code, *owner.back_up]:
        assert secret not in everything and two_step.plain(secret) not in everything


def test_a_password_alone_lets_nobody_in(owner):
    browser = owner.another()
    first = owner.first_step(browser)
    assert set(first.json()) == {"ticket"} and "set-cookie" not in first.headers
    said(browser.get("/api/staff/me"), 401, "SIGNED_OUT")
    # Nor does the ticket, whatever it is given to.
    ticket = first.json()["ticket"]
    browser.cookies.set(COOKIE, ticket, domain="api.test")
    said(browser.get("/api/staff/me"), 401, "SIGNED_OUT")
    said(browser.post("/api/staff/start/finish", json={"ticket": ticket, "code": owner.code()}), 400, "START_AGAIN")


def test_the_name_may_be_typed_with_capitals_and_spaces(owner):
    sent = {"signInName": "  Nila ", "password": PASSWORD}
    assert owner.another().post("/api/staff/sign-in", json=sent).status_code == 200


# --- a name nobody has ------------------------------------------------------------


def test_a_wrong_name_and_a_wrong_password_are_the_same_answer_and_the_same_work(owner, add_person, monkeypatch):
    """Held by counting the work, not by a stopwatch (S2)."""
    add_person("newcomer")  # added, and nothing chosen yet
    checked = []
    real = passwords.matches
    monkeypatch.setattr(passwords, "matches", lambda db, typed, kept: checked.append(1) or real(db, typed, kept))
    answers = []
    for name in ("nila", "nobody", "newcomer"):
        browser = owner.another()
        for _ in range(TRIES["password"].times + 1):
            got = browser.post("/api/staff/sign-in", json={"signInName": name, "password": "not this one at all"})
            error = got.json()["error"]
            del error["reference"]
            answers.append((got.status_code, json.dumps(error)))
    third = len(answers) // 3
    assert answers[:third] == answers[third : 2 * third] == answers[2 * third :]
    assert [status for status, _ in answers[:third]] == [400] * 5 + [429], "waiting included"
    assert len(checked) == 15


def test_a_person_who_is_switched_off_is_a_name_nobody_has(owner, db):
    staff = db.scalar(select(Staff))
    staff.switched_off_at = staff.added_at
    db.commit()
    said(owner.first_step(owner.another()), 400, "SIGN_IN_WRONG")


# --- wrong tries ------------------------------------------------------------------


def wrong_passwords(person, browser, times):
    return [person.first_step(browser, "not this one at all").status_code for _ in range(times)]


def test_five_wrong_passwords_and_then_a_wait_which_ends(owner):
    browser = owner.another()
    assert wrong_passwords(owner, browser, 6) == [400] * 5 + [429]
    # The right one doesn't help now, and asking doesn't make the wait longer.
    owner.time.go(minutes=10)
    assert "about 5 minutes" in said(owner.first_step(browser), 429, "TOO_MANY_PASSWORDS")
    owner.time.go(minutes=5)
    assert owner.sign_in(browser).status_code == 200


def test_the_wait_runs_from_the_last_wrong_try_and_then_the_count_begins_again(owner):
    browser = owner.another()
    assert wrong_passwords(owner, browser, 4) == [400] * 4
    owner.time.go(minutes=10)
    assert wrong_passwords(owner, browser, 1) == [400]
    owner.time.go(minutes=14)
    assert wrong_passwords(owner, browser, 1) == [429]
    owner.time.go(minutes=1)
    assert wrong_passwords(owner, browser, 6) == [400] * 5 + [429]


def test_wrong_tries_from_one_network_shut_nobody_out_on_another(owner):
    assert wrong_passwords(owner, owner.another(ELSEWHERE), 6)[-1] == 429
    assert owner.sign_in(owner.another()).status_code == 200
    assert owner.first_step(owner.another(ELSEWHERE)).status_code == 429, "and it doesn't free the other one"


def test_wrong_tries_for_one_name_hold_up_no_other(owner, add_person):
    ravi = add_person("ravi")
    ravi.set_up()
    wrong_passwords(owner, owner.another(), 6)
    assert ravi.sign_in(ravi.another()).status_code == 200


def test_a_right_password_gives_only_its_own_try_back(owner):
    browser = owner.another()
    assert wrong_passwords(owner, browser, 4) == [400] * 4
    for _ in range(3):
        assert owner.first_step(browser).status_code == 200
    assert wrong_passwords(owner, browser, 2) == [400, 429]


def second(browser, ticket, code):
    return browser.post("/api/staff/sign-in/code", json={"ticket": ticket, "code": code})


def test_a_fresh_password_step_doesnt_clear_the_wrong_codes(owner):
    """Four wrong codes, the password again, four more: that once went on for ever."""
    browser, answers = owner.another(), []
    for _ in range(3):
        ticket = owner.first_step(browser).json()["ticket"]
        answers += [second(browser, ticket, owner.wrong_code()).status_code for _ in range(2)]
    assert answers == [400] * 5 + [429]
    ticket = owner.first_step(browser).json()["ticket"]
    said(second(browser, ticket, owner.code()), 429, "TOO_MANY_CODES")


def test_wrong_codes_from_one_network_shut_nobody_out_on_another(owner):
    browser = owner.another(ELSEWHERE)
    ticket = owner.first_step(browser).json()["ticket"]
    assert [second(browser, ticket, owner.wrong_code()).status_code for _ in range(6)] == [400] * 5 + [429]
    assert owner.sign_in(owner.another()).status_code == 200


def test_wrong_codes_from_many_networks_are_counted_together(owner):
    answers = []
    for n in range(4):
        browser = owner.another(f"198.51.100.{n}")
        ticket = owner.first_step(browser).json()["ticket"]
        answers += [second(browser, ticket, owner.wrong_code()).status_code for _ in range(5)]
    assert answers == [400] * TRIES["code from everywhere"].times + [429] * 5
    owner.time.go(minutes=61)
    assert owner.sign_in(owner.another()).status_code == 200


def test_signing_in_puts_the_wrong_tries_away(owner):
    browser = owner.another()
    for _ in range(3):
        wrong_passwords(owner, browser, 4)
        ticket = owner.first_step(browser).json()["ticket"]
        assert [second(browser, ticket, owner.wrong_code()).status_code for _ in range(4)] == [400] * 4
        assert owner.sign_in(browser).status_code == 200


def test_ten_wrong_codes_at_the_same_instant_are_all_counted(owner, monkeypatch):
    """And no more than five of them are ever looked at (S14)."""
    looked = []
    real = two_step.step_of
    monkeypatch.setattr(two_step, "step_of", lambda secret, typed: looked.append(1) or real(secret, typed))
    browsers = [owner.another() for _ in range(10)]
    ticket = owner.first_step(browsers[0]).json()["ticket"]
    with ThreadPoolExecutor(10) as pool:
        answers = sorted(pool.map(lambda b: second(b, ticket, owner.wrong_code()).status_code, browsers))
    assert answers == [400] * 5 + [429] * 5 and len(looked) == 5


def test_ten_wrong_passwords_at_the_same_instant_are_all_counted(owner):
    with ThreadPoolExecutor(10) as pool:
        answers = sorted(pool.map(lambda b: wrong_passwords(owner, b, 1)[0], [owner.another() for _ in range(10)]))
    assert answers == [400] * 5 + [429] * 5


def test_old_tries_are_forgotten(db, time):
    for n in range(5):
        tries.wait_for(db, "password", f"name{n}", "a")
    time.go(hours=25)
    tries.wait_for(db, "password", "new", "a")
    rows = db.execute(text("select who, network from sign_in_failures")).all()
    assert rows == [(keys.mark("who tried", "new"), "a")], "and no name is written down"


# --- a code works once ------------------------------------------------------------


def at_once(work, times=2):
    with ThreadPoolExecutor(times) as pool:
        return [f.result() for f in [pool.submit(work, n) for n in range(times)]]


def codes_of(responses):
    return sorted(r.json()["error"]["code"] if r.status_code >= 400 else "in" for r in responses)


def test_an_authenticator_code_works_once(owner):
    code = owner.code()
    assert owner.sign_in(owner.another(), code).status_code == 200
    message = said(owner.sign_in(owner.another(), code), 400, "CODE_USED")
    assert "next one" in message
    # One typed early, from a phone that is ahead, can't be used again later.
    early = two_step.code_at(owner.secret, int(owner.time.at // 30) + 1)
    assert owner.sign_in(owner.another(), early).status_code == 200
    owner.time.go(seconds=30)
    said(owner.sign_in(owner.another(), early), 400, "CODE_USED")


def test_an_authenticator_code_sent_twice_at_once_works_once(owner):
    browsers = [owner.another(), owner.another()]
    tickets = [owner.first_step(b).json()["ticket"] for b in browsers]
    code = owner.code()
    assert codes_of(at_once(lambda n: second(browsers[n], tickets[n], code))) == ["CODE_USED", "in"]


def test_a_back_up_code_works_once_however_it_is_typed(owner, db):
    typed = owner.back_up[3].lower().replace("-", " ")
    assert owner.sign_in(owner.another(), typed).json()["backUpCodesLeft"] == 9
    said(owner.sign_in(owner.another(), owner.back_up[3]), 400, "CODE_WRONG")
    assert history(db)[-1] == ("Nila", "Signed In With a Back-Up Code", "Nila", "", "9 left")


def test_a_back_up_code_sent_twice_at_once_works_once(owner):
    browsers = [owner.another(), owner.another()]
    tickets = [owner.first_step(b).json()["ticket"] for b in browsers]
    answers = at_once(lambda n: second(browsers[n], tickets[n], owner.back_up[0]))
    assert codes_of(answers) == ["CODE_WRONG", "in"]


def test_somebody_elses_codes_are_no_use(owner, add_person):
    ravi = add_person("ravi")
    ravi.set_up()
    said(owner.sign_in(owner.another(), ravi.back_up[0]), 400, "CODE_WRONG")
    said(owner.sign_in(owner.another(), ravi.code()), 400, "CODE_WRONG")


def test_a_ticket_is_good_for_five_minutes(owner):
    browser = owner.another()
    ticket = owner.first_step(browser).json()["ticket"]
    owner.time.go(minutes=5, seconds=1)
    said(second(browser, ticket, owner.code()), 400, "START_AGAIN")


# --- the start code ---------------------------------------------------------------


def begin(person, browser=None, password=PASSWORD, code=None):
    sent = {"signInName": person.sign_in_name, "startCode": code or person.start_code, "password": password}
    return (browser or person.another()).post("/api/staff/start", json=sent)


def finish(person, began, browser=None):
    got = began.json()
    code = two_step.code_at(got["secret"], int(person.time.at // 30))
    return (browser or person.another()).post("/api/staff/start/finish", json={"ticket": got["ticket"], "code": code})


def test_a_start_code_works_once(add_person):
    nila = add_person()
    began = [begin(nila), begin(nila)]
    assert finish(nila, began[0]).status_code == 200
    said(finish(nila, began[1]), 400, "START_AGAIN")
    said(begin(nila), 400, "START_CODE_WRONG")


def test_a_start_code_finished_twice_at_once_works_once(add_person, db):
    nila = add_person()
    began, browsers = [begin(nila), begin(nila)], [nila.another(), nila.another()]
    assert codes_of(at_once(lambda n: finish(nila, began[n], browsers[n]))) == ["START_AGAIN", "in"]
    assert db.scalar(text("select count(*) from staff_codes where kind = 'back-up'")) == 10
    assert sorted(nila.is_in(b) for b in browsers) == [False, True]


def test_begun_and_left_changes_nothing(add_person, db):
    nila = add_person()
    assert begin(nila).status_code == 200
    staff = db.scalar(select(Staff))
    assert staff.password_hash is None and staff.two_step_secret is None
    said(nila.first_step(nila.another()), 400, "SIGN_IN_WRONG")
    nila.set_up()


def test_a_start_code_runs_out_after_a_day(add_person):
    nila = add_person()
    nila.time.go(hours=23, minutes=59)
    began = begin(nila)
    nila.time.go(minutes=1)
    said(finish(nila, began), 400, "START_AGAIN")
    said(begin(nila), 400, "START_CODE_WRONG")


def test_setting_up_can_take_a_quarter_of_an_hour(add_person):
    nila = add_person()
    began = begin(nila)
    nila.time.go(minutes=15, seconds=1)
    said(finish(nila, began), 400, "START_AGAIN")


def test_a_wrong_start_code_and_a_wrong_name_are_the_same_and_are_counted(add_person):
    nila, browser = add_person(), None
    browser = nila.another()
    for name in ("nila", "nobody"):
        sent = {"signInName": name, "startCode": "AAAA-BBBB", "password": PASSWORD}
        answers = [browser.post("/api/staff/start", json=sent) for _ in range(6)]
        assert codes_of(answers) == ["START_CODE_WRONG"] * 5 + ["TOO_MANY_CODES"]
    # Not from here for now, but from somewhere else.
    assert begin(nila, nila.another()).status_code == 429
    assert begin(nila, nila.another(ELSEWHERE)).status_code == 200


def test_somebody_elses_start_code_is_no_use(add_person):
    nila, ravi = add_person(), add_person("ravi")
    said(begin(nila, code=ravi.start_code), 400, "START_CODE_WRONG")


def test_a_back_up_code_is_no_start_code(owner):
    said(begin(owner, code=owner.back_up[0]), 400, "START_CODE_WRONG")


def test_a_weak_password_is_refused_and_the_code_is_not_used_up(add_person):
    nila = add_person()
    said(begin(nila, password="password1234"), 400, "PASSWORD_COMMON")
    said(begin(nila, password="short"), 400, "PASSWORD_SHORT")
    nila.set_up()


def test_a_wrong_code_from_the_new_phone_is_said_and_the_start_code_still_works(add_person):
    nila = add_person()
    began = begin(nila).json()
    sent = {"ticket": began["ticket"], "code": nila.wrong_code(began["secret"])}
    assert "just added" in said(nila.browser.post("/api/staff/start/finish", json=sent), 400, "NEW_CODE_WRONG")
    nila.set_up()


def test_the_code_that_set_it_up_is_used_up(add_person):
    nila = add_person()
    began = begin(nila)
    nila.secret = began.json()["secret"]
    assert finish(nila, began).status_code == 200
    said(nila.sign_in(nila.another(), two_step.code_at(nila.secret, int(nila.time.at // 30))), 400, "CODE_USED")


def test_a_new_start_code_ends_everything_there_was(owner, db):
    """A lost phone: the old one is worth nothing from that moment."""
    browser, waiting = owner.browser, owner.another()
    ticket = owner.first_step(waiting).json()["ticket"]
    staff = db.scalar(select(Staff))
    new = make_start_code(db, staff)
    db.commit()
    said(browser.get("/api/staff/me"), 401, "ENDED")
    said(second(waiting, ticket, owner.code()), 400, "START_AGAIN")
    said(owner.first_step(owner.another()), 400, "SIGN_IN_WRONG")
    assert db.scalar(text("select count(*) from staff_codes")) == 1
    owner.start_code = new
    owner.set_up(owner.another())


# --- how long it lasts ------------------------------------------------------------


def test_thirty_minutes_without_use_and_it_is_over(owner):
    owner.time.go(minutes=29, seconds=59)
    assert owner.browser.get("/api/staff/devices").status_code == 200
    owner.time.go(minutes=29, seconds=59)
    assert owner.is_in(), "it was used in between"
    owner.time.go(seconds=1)
    said(owner.browser.get("/api/staff/devices"), 401, "IDLE")


@pytest.mark.parametrize(("holds", "hours"), [("made-up", 12), ("real", 0.5), (None, 0.5)])
def test_it_is_a_working_day_only_while_every_family_is_made_up(owner, holds, hours):
    """His yes, 31 Dec 2026. A real family makes it short again by itself, and so
    does a database that doesn't say (T17)."""
    mark_database(holds)
    me = owner.browser.get("/api/staff/me").json()
    assert me["idleAfterSeconds"] == me["idleInSeconds"] == hours * 3600
    owner.time.go(minutes=30, seconds=1)
    here = owner.browser.get("/api/staff/devices")
    if hours == 12:
        assert here.status_code == 200 and len(here.json()) == 1
        owner.time.go(hours=12)
        said(owner.browser.get("/api/staff/devices"), 401, "TWELVE_HOURS")
    else:
        said(here, 401, "IDLE")


def test_the_question_the_page_asks_by_itself_is_not_use(owner):
    for _ in range(2):
        owner.time.go(minutes=14)
        assert owner.is_in()
    assert owner.browser.get("/api/staff/me").json()["idleInSeconds"] == 120
    owner.time.go(minutes=2)
    said(owner.browser.get("/api/staff/me"), 401, "IDLE")


def test_twelve_hours_and_it_is_over_however_busy(owner):
    for _ in range(12 * 60 // 20 - 1):
        owner.time.go(minutes=20)
        assert owner.browser.get("/api/staff/devices").status_code == 200
    owner.time.go(minutes=20)
    assert "12 hours" in said(owner.browser.get("/api/staff/devices"), 401, "TWELVE_HOURS")


def test_signing_out_ends_this_one_only(owner):
    other = owner.another()
    owner.sign_in(other)
    token = owner.browser.cookies.get(COOKIE)
    done = owner.browser.post("/api/staff/sign-out")
    assert done.status_code == 204 and "Max-Age=0" in done.headers["set-cookie"]
    assert not owner.browser.cookies and owner.is_in(other)
    # A copy of the cookie is worth nothing either.
    owner.browser.cookies.set(COOKIE, token, domain="api.test")
    said(owner.browser.get("/api/staff/me"), 401, "ENDED")


def test_a_person_switched_off_is_out_at_once(owner, db):
    db.execute(text("update staff set switched_off_at = now()"))
    db.commit()
    said(owner.browser.get("/api/staff/me"), 401, "SWITCHED_OFF")


def test_a_role_taken_away_counts_at_once(owner, db):
    assert owner.browser.get("/api/control/people").status_code == 200
    db.scalar(select(Staff)).roles = [Role.ACADEMIC_REVIEWER.value]
    db.commit()
    said(owner.browser.get("/api/control/people"), 403, "NOT_YOURS")
    assert owner.is_in()


def test_the_cookie_counts_from_krama_control_only(owner):
    """Another of our own pages may not use it, though the browser would send it."""
    assert owner.is_in()
    for method, path in [("GET", "/api/staff/me"), ("POST", "/api/staff/sign-out"), ("GET", "/api/control/people")]:
        said(owner.browser.request(method, path, headers={"Origin": FAMILIES}), 403, "WRONG_ADDRESS")
    said(owner.browser.post("/api/staff/sign-in", headers={"Origin": FAMILIES}, json={}), 403, "WRONG_ADDRESS")
    assert owner.is_in()


# --- signed-in devices ------------------------------------------------------------


def devices(person, browser=None):
    return (browser or person.browser).get("/api/staff/devices").json()


def test_only_devices_that_are_still_signed_in_are_listed(owner, db):
    phone = owner.another(device="Mozilla/5.0 (iPhone; CPU iPhone OS 26_0) Version/26 Safari/604.1")
    laptop = owner.another(device="Mozilla/5.0 (Macintosh; Intel Mac OS X) Firefox/146.0")
    idle, gone = owner.another(), owner.another()
    owner.sign_in(idle)
    owner.time.go(minutes=20)
    assert owner.is_in() and devices(owner)
    for browser in (phone, laptop, gone):
        owner.sign_in(browser)
    gone.post("/api/staff/sign-out")
    owner.time.go(minutes=12)
    listed = devices(owner)
    assert [(d["device"], d["here"]) for d in listed if d["here"]] == [("Chrome on Windows", True)]
    assert sorted(d["device"] for d in listed) == ["Chrome on Windows", "Firefox on Mac", "Safari on iPhone"]
    assert db.scalar(text("select count(*) from staff_sessions")) == 5


def test_one_device_can_be_signed_out_from_another(owner, db):
    other = owner.another(device="Firefox/146 Windows")
    owner.sign_in(other)
    theirs = next(d for d in devices(owner) if not d["here"])
    assert owner.browser.post(f"/api/staff/devices/{theirs['id']}/end").status_code == 204
    said(other.get("/api/staff/me"), 401, "ENDED")
    assert history(db)[-1] == ("Nila", "Device Signed Out", "Nila", "Firefox on Windows", "")
    said(owner.browser.post(f"/api/staff/devices/{theirs['id']}/end"), 404, "NOT_FOUND")


def test_somebody_elses_device_and_one_that_never_was_are_the_same(owner, add_person):
    ravi = add_person("ravi")
    ravi.set_up()
    theirs = devices(ravi)[0]["id"]
    answers = [owner.browser.post(f"/api/staff/devices/{i}/end") for i in (theirs, "no-such-device")]
    assert codes_of(answers) == ["NOT_FOUND", "NOT_FOUND"]
    assert answers[0].json()["error"]["message"] == answers[1].json()["error"]["message"]
    assert ravi.is_in()


def test_what_a_browser_says_about_itself_is_never_kept(add_person, db):
    nila = add_person()
    nila.browser = nila.another(device="<b>Anaya</b> " * 50)
    nila.set_up()
    assert db.scalar(select(StaffSession.device)) == "A browser we don’t know"


def test_old_sign_ins_are_forgotten(owner, db):
    owner.time.go(hours=24 * 31)
    owner.sign_in(owner.another())
    assert db.scalar(text("select count(*) from staff_sessions")) == 1


# --- changing one's own sign-in ---------------------------------------------------


def test_a_new_password_ends_every_other_sign_in(owner, db):
    other, late = owner.another(), owner.another()
    owner.sign_in(other)
    ticket = owner.first_step(late).json()["ticket"]
    sent = {"password": PASSWORD, "code": owner.code(), "newPassword": NEW}
    assert owner.browser.post("/api/staff/password", json=sent).json() == {"otherDevicesSignedOut": 1}
    assert owner.is_in() and not owner.is_in(other)
    said(second(late, ticket, owner.code()), 400, "START_AGAIN")
    said(owner.first_step(owner.another()), 400, "SIGN_IN_WRONG")
    owner.password = NEW
    assert owner.sign_in(owner.another()).status_code == 200
    assert history(db)[-1][1] == "Password Changed"


def test_a_sign_in_that_was_already_on_its_way_with_the_old_password_is_refused(owner, monkeypatch):
    """The password changes while the old one is being checked (S7, R6-3)."""
    real, browser = passwords.matches, owner.another()
    code = owner.code()

    def slow(db, typed, kept):
        right = real(db, typed, kept)
        monkeypatch.setattr(passwords, "matches", real)
        sent = {"password": PASSWORD, "code": code, "newPassword": NEW}
        assert owner.browser.post("/api/staff/password", json=sent).status_code == 200
        return right

    monkeypatch.setattr(passwords, "matches", slow)
    ticket = owner.first_step(browser).json()["ticket"]
    said(second(browser, ticket, owner.code()), 400, "START_AGAIN")


@pytest.mark.parametrize("path", ["password", "phone", "back-up-codes"])
def test_being_signed_in_is_not_enough_to_change_it(owner, path, db):
    """Somebody may have found the screen open."""
    before = db.execute(text("select staff::text from staff")).scalar()
    more = {"newPassword": NEW} if path == "password" else {}

    def send(password, code):
        return owner.browser.post(f"/api/staff/{path}", json={"password": password, "code": code, **more})

    said(send("not this one at all", owner.code()), 400, "PASSWORD_WRONG")
    said(send(PASSWORD, owner.wrong_code()), 400, "CODE_WRONG")
    for _ in range(4):
        send(PASSWORD, owner.wrong_code())
    said(send(PASSWORD, owner.code()), 429, "TOO_MANY_CODES")
    for _ in range(4):
        send("not this one at all", owner.wrong_code())
    said(send(PASSWORD, owner.code()), 429, "TOO_MANY_PASSWORDS")
    db.rollback()
    assert db.execute(text("select staff::text from staff")).scalar() == before
    assert owner.is_in(), "and the page stays"


def test_a_new_password_has_to_be_new_and_good(owner):
    def send(new):
        sent = {"password": PASSWORD, "code": owner.code(), "newPassword": new}
        return owner.browser.post("/api/staff/password", json=sent)

    said(send(PASSWORD), 400, "PASSWORD_SAME")
    said(send("nila likes tea and rain"), 400, "PASSWORD_HAS_NAME")
    # Neither used the code up, nor the tries.
    assert send(NEW).status_code == 200


def test_moving_to_a_new_phone(owner, db):
    other, old = owner.another(), owner.secret
    owner.sign_in(other)
    began = owner.browser.post("/api/staff/phone", json={"password": PASSWORD, "code": owner.code()}).json()
    assert set(began) == {"ticket", "secret", "square"}
    # Until it is finished the old phone still works.
    assert owner.sign_in(other).status_code == 200
    old_codes, step = owner.back_up, int(owner.time.at // 30)
    wrong = {"ticket": began["ticket"], "code": two_step.code_at(old, step)}
    said(owner.browser.post("/api/staff/phone/finish", json=wrong), 400, "NEW_CODE_WRONG")
    owner.secret = began["secret"]
    done = owner.browser.post("/api/staff/phone/finish", json={"ticket": began["ticket"], "code": owner.code()})
    assert done.json()["otherDevicesSignedOut"] == 2 and owner.is_in() and not owner.is_in(other)
    said(owner.sign_in(owner.another(), two_step.code_at(old, int(owner.time.at // 30) + 1)), 400, "CODE_WRONG")
    said(owner.sign_in(owner.another(), old_codes[0]), 400, "CODE_WRONG")
    assert owner.sign_in(owner.another(), done.json()["backUpCodes"][0]).status_code == 200
    assert [line[1] for line in history(db)][-2:] == ["Moved to a New Phone", "Signed In With a Back-Up Code"]


def test_of_two_moves_begun_only_the_first_one_finished_counts(owner):
    began = [
        owner.browser.post("/api/staff/phone", json={"password": PASSWORD, "code": owner.code()}).json()
        for _ in range(2)
    ]

    def done(n):
        code = two_step.code_at(began[n]["secret"], int(owner.time.at // 30))
        return owner.browser.post("/api/staff/phone/finish", json={"ticket": began[n]["ticket"], "code": code})

    assert codes_of(at_once(done)) == ["START_AGAIN", "in"]


def test_a_move_can_be_finished_only_where_it_began(owner):
    other = owner.another()
    owner.sign_in(other)
    began = owner.browser.post("/api/staff/phone", json={"password": PASSWORD, "code": owner.code()}).json()
    owner.time.go(seconds=30)
    code = two_step.code_at(began["secret"], int(owner.time.at // 30))
    said(other.post("/api/staff/phone/finish", json={"ticket": began["ticket"], "code": code}), 400, "START_AGAIN")


def test_new_back_up_codes_take_the_place_of_the_old(owner):
    old = owner.back_up
    sent = {"password": PASSWORD, "code": old[0]}
    new = owner.browser.post("/api/staff/back-up-codes", json=sent).json()["backUpCodes"]
    assert len(new) == 10 and not set(new) & set(old)
    said(owner.sign_in(owner.another(), old[1]), 400, "CODE_WRONG")
    assert owner.sign_in(owner.another(), new[1]).status_code == 200


# --- what is written down ---------------------------------------------------------


def test_no_password_or_code_is_ever_in_the_log_or_sent_back(owner, caplog):
    with caplog.at_level(logging.DEBUG):
        browser = owner.another()
        answers = [
            owner.first_step(browser, "my secret mistake"),
            browser.post("/api/staff/sign-in", json={"signInName": "my secret mistake", "password": {"a": "typed"}}),
            browser.post("/api/staff/sign-in/code", json={"ticket": "x", "code": "typed" * 100}),
            browser.post("/api/staff/sign-in", json={"signInName": "a", "password": "b", "extra": "typed"}),
        ]
    written = "\n".join(logging.Formatter("%(message)s").format(r) for r in caplog.records)
    for text_ in [written, *(a.text for a in answers)]:
        assert "secret mistake" not in text_ and "typed" not in text_
    assert [a.status_code for a in answers] == [400, 422, 422, 422]


def test_a_staff_code_row_is_never_both_kinds(owner, db):
    kinds = db.execute(select(StaffCode.kind, StaffCode.ends_at.is_not(None), StaffCode.used_at.is_not(None))).all()
    assert sorted(set(kinds)) == [("back-up", False, False), ("start", True, True)]
