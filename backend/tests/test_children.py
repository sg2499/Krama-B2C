"""A child's sign-in, the phones it is on, and that no child ever meets another's
account (S1 to S9, S14, F1 to F4, W6)."""

import threading
import time as real_time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError, ProgrammingError

from app import children, clock, keys, passwords
from app.children import COOKIE, Child, ChildChoices, ChildCourse, ChildSession, ChildSignIn, Consent
from app.courses.tables import Chapter, Course
from app.database import SessionLocal, engine, owner_engine
from app.errors import Refused
from app.limits import LIMITS, Limit
from app.main import app
from app.tries import SignInFailure
from app.who_may_call import rules
from tests.conftest import CONTROL, DESK, FAMILIES, HOME, mark_database, said

CHILD_ROUTES = sorted(route for route, may in rules(app).items() if may == "child")
WITH_A_CHILD = [route for route in CHILD_ROUTES if route != ("GET", "/api/child/me")]
CHOICES = {"language": "english", "days": [1, 3, 5], "minutes": 20, "subjects": []}
# Something each route takes, so a refusal is never only for what was sent.
SENT = {"/api/child/choices": CHOICES, "/api/child/test/skip-ahead": {"days": 7}}


def ask(phone, method, path, **more):
    return phone.request(method, path, json=SENT.get(path, {}) if method == "POST" else None, **more)


def everything_kept(db, child_id):
    """All that is kept about one child, to see that nothing of it moved."""
    db.rollback()
    kept = [db.execute(select(Child.days_ahead).where(Child.id == child_id)).all()]
    for table in (ChildChoices, ChildCourse, ChildSignIn, Consent):
        kept.append(db.execute(select(*table.__table__.columns).where(table.child_id == child_id)).all())
    kept.append(
        db.execute(select(ChildSession.id, ChildSession.ended_at).where(ChildSession.child_id == child_id)).all()
    )
    return kept


# --- signing in -------------------------------------------------------------------


def test_a_child_signs_in_and_is_known_on_the_next_page(add_family):
    anaya = add_family()[0]
    said(anaya.phone.get("/api/child/me"), 401, "SIGNED_OUT")
    got = anaya.sign_in()
    assert got.status_code == 200
    assert got.json() == {
        "id": anaya.me["id"],
        "firstName": "Anaya",
        "board": "CBSE",
        "classLevel": "5",
        "today": clock.today().isoformat(),
        "met": False,
        "isTest": True,
        "buddy": True,
    }
    assert anaya.phone.get("/api/child/me").json() == got.json()


def test_the_name_is_read_the_way_a_child_types_it(add_family):
    anaya = add_family()[0]
    anaya.sign_in_name = "  Anaya.R "
    assert anaya.sign_in().status_code == 200


def test_scripts_cant_read_the_cookie_and_it_stays_when_the_browser_closes(add_family):
    set_to = add_family()[0].sign_in().headers["set-cookie"]
    name, _, rest = set_to.partition("=")
    assert name == "__Host-kh_child"
    parts = {part.strip().lower() for part in rest.split(";")[1:]}
    assert {"httponly", "secure", "samesite=lax", "path=/", f"max-age={90 * 86400}"} <= parts
    assert not any(part.startswith("domain") for part in parts)


def test_the_database_never_holds_the_password_or_what_is_in_the_cookie(anaya_and_kabir):
    anaya = anaya_and_kabir[0]
    with owner_engine.connect() as db:
        kept = str(db.execute(text("select * from child_sign_ins")).all())
        kept += str(db.execute(text("select * from child_sessions")).all())
    assert anaya.password not in kept and anaya.phone.cookies[COOKIE] not in kept
    assert "$argon2id$" in kept


def test_a_wrong_name_and_a_wrong_password_get_the_same_words_and_the_same_work(add_family, monkeypatch):
    anaya, checks = add_family()[0], []
    real = passwords.matches
    monkeypatch.setattr(passwords, "matches", lambda *a, **k: checks.append((a[2] is None, k)) or real(*a, **k))
    wrong = anaya.sign_in(password="three wrong words")
    anaya.sign_in_name = "nobody.here"
    nobody = anaya.sign_in()
    assert said(wrong, 400, "SIGN_IN_WRONG") == said(nobody, 400, "SIGN_IN_WRONG")
    assert "password" in said(nobody, 400, "SIGN_IN_WRONG")
    # One slow check each, whatever there was to compare with, in the families' queue.
    assert checks == [(False, {"family": True}), (True, {"family": True})]


def test_ten_wrong_passwords_at_the_same_instant_are_all_counted(add_family, monkeypatch):
    anaya, looked = add_family()[0], []
    monkeypatch.setattr(passwords, "matches", lambda *a, **k: looked.append(1) and False)
    start = threading.Barrier(10)

    def one(_):
        phone = anaya.another()
        start.wait()
        return anaya.sign_in(phone, "wrong words here").status_code

    with ThreadPoolExecutor(10) as pool:
        got = sorted(pool.map(one, range(10)))
    assert got == [400] * 5 + [429] * 5 and len(looked) == 5


def test_five_wrong_make_that_network_wait_and_nobody_else(add_family):
    """S3: nobody can shut a child out from somewhere else."""
    anaya, kabir = add_family()
    at_home = anaya.another("198.51.100.4")
    assert anaya.sign_in(at_home).status_code == 200
    for _ in range(5):
        said(anaya.sign_in(password="wrong words here"), 400, "SIGN_IN_WRONG")
    assert "15 minutes" in said(anaya.sign_in(), 429, "TOO_MANY_PASSWORDS")
    # Her own phone goes on, another network may try, and her brother is not held up.
    assert anaya.is_in(at_home)
    assert anaya.sign_in(anaya.another("198.51.100.9")).status_code == 200
    assert kabir.sign_in(kabir.another()).status_code == 200
    anaya.time.go(minutes=15, seconds=1)
    assert anaya.sign_in().status_code == 200


def test_a_right_password_clears_her_own_count(add_family, db):
    anaya = add_family()[0]
    for _ in range(4):
        anaya.sign_in(password="wrong words here")
    assert anaya.sign_in().status_code == 200
    assert db.scalar(select(func.count()).select_from(SignInFailure)) == 0


def test_a_family_s_tries_and_krama_s_are_counted_apart(add_family, add_person):
    kid, person = add_family()[0], add_person("anaya.r")
    for _ in range(5):
        kid.sign_in(password="wrong words here")
    said(kid.sign_in(), 429, "TOO_MANY_PASSWORDS")
    browser = person.another("203.0.113.7")
    said(person.first_step(browser), 400, "SIGN_IN_WRONG")


def test_a_password_changed_while_the_old_one_is_checked_lets_nobody_in(add_family, monkeypatch, db):
    """S7. The change lands between the check and the sign-in."""
    anaya = add_family()[0]
    real = passwords.matches

    def slow(*asked, **more):
        right = real(*asked, **more)
        with SessionLocal() as other:
            row = children.lock_sign_in(other, ChildSignIn.sign_in_name == "anaya.r")
            children.change_password(other, row, "changed meanwhile")
            other.commit()
        return right

    monkeypatch.setattr(passwords, "matches", slow)
    said(anaya.sign_in(), 400, "SIGN_IN_WRONG")
    assert COOKIE not in anaya.phone.cookies
    assert db.scalar(select(func.count()).select_from(ChildSession)) == 0


def test_a_sign_in_waits_for_a_change_that_is_being_written(add_family, monkeypatch):
    """The same, one step later: the change holds the row, and isn't saved yet."""
    anaya = add_family()[0]
    with SessionLocal() as other, ThreadPoolExecutor(1) as pool:
        row = children.lock_sign_in(other, ChildSignIn.sign_in_name == "anaya.r")
        children.change_password(other, row, "changed meanwhile")
        other.flush()
        trying = pool.submit(anaya.sign_in)
        with pytest.raises(TimeoutError):
            trying.result(timeout=0.8)
        other.commit()
        said(trying.result(timeout=10), 400, "SIGN_IN_WRONG")


def test_a_changed_password_ends_every_phone_and_says_so(add_family, db):
    anaya, kabir = add_family()
    phones = [anaya.phone, anaya.another(), anaya.another("198.51.100.4")]
    for phone in phones:
        anaya.sign_in(phone)
    kabir.sign_in()
    row = children.lock_sign_in(db, ChildSignIn.sign_in_name == "anaya.r")
    new = "lantern cedar kite"
    assert children.change_password(db, row, passwords._hasher.hash(new)) == 3
    db.commit()
    for phone in phones:
        assert "password was changed" in said(phone.get("/api/child/me"), 401, "PASSWORD_CHANGED")
    assert kabir.is_in()
    said(anaya.sign_in(), 400, "SIGN_IN_WRONG")
    assert anaya.sign_in(password=new).status_code == 200


def test_signing_in_holds_no_connection_while_the_password_is_checked(add_family, monkeypatch):
    anaya, held = add_family()[0], []

    class Looks:
        def verify(self, kept, typed):
            held.append(engine.pool.checkedout())

    monkeypatch.setattr(passwords, "_hasher", Looks())
    assert anaya.sign_in().status_code == 200 and held == [0]


def test_a_crowd_of_families_never_fills_krama_s_places(monkeypatch):
    """S4. The families' places run out first, and staff can still get in."""
    go, room = threading.Event(), passwords.FAMILIES_AT_MOST

    class Slow:
        def verify(self, kept, typed):
            go.wait(5)

    monkeypatch.setattr(passwords, "_hasher", Slow())

    def one(family):
        with SessionLocal() as db:
            try:
                return passwords.matches(db, "x", "y", family=family)
            except Refused as no:
                return no.code

    def until(places, left):
        for _ in range(300):
            if places._value == left:
                return
            real_time.sleep(0.01)
        go.set()
        pytest.fail(f"{places._value} places left, not {left}")

    with ThreadPoolExecutor(room + 3) as pool:
        waiting = [pool.submit(one, True) for _ in range(room)]
        until(passwords._families, 0)
        until(passwords._queue, passwords.WAITING_AT_MOST + 1 - room)
        assert one(True) == "SIGN_IN_BUSY"
        staff = pool.submit(one, False)
        until(passwords._queue, passwords.WAITING_AT_MOST - room)
        go.set()
        assert staff.result() is True and all(w.result() is True for w in waiting)
    assert passwords._families._value == room and passwords._queue._value == passwords.WAITING_AT_MOST + 1


# --- how long it lasts --------------------------------------------------------------


def test_fourteen_days_without_use_and_not_a_second_less(anaya_and_kabir):
    anaya, kabir = anaya_and_kabir
    anaya.time.go(hours=14 * 24, seconds=-1)
    assert anaya.is_in()
    anaya.time.go(seconds=1)
    assert anaya.is_in(), "it was used a second ago"
    said(kabir.phone.get("/api/child/me"), 401, "NOT_USED")


def test_ninety_days_at_most_however_often_it_is_used(anaya_and_kabir):
    anaya = anaya_and_kabir[0]
    for _ in range(89):
        anaya.time.go(hours=24)
        assert anaya.is_in()
    anaya.time.go(hours=24, seconds=-1)
    assert anaya.is_in()
    anaya.time.go(seconds=1)
    said(anaya.phone.get("/api/child/me"), 401, "LONG_AGO")


def test_use_is_written_once_an_hour_and_the_cookie_given_again_with_what_is_left(anaya_and_kabir, db):
    """A browser may keep a cookie for less long than it was told."""
    anaya = anaya_and_kabir[0]
    used = select(ChildSession.last_used_at).where(ChildSession.child_id == anaya.me["id"])
    first = db.scalar(used)
    anaya.time.go(minutes=59)
    assert "set-cookie" not in anaya.phone.get("/api/child/choices").headers
    db.rollback()
    assert db.scalar(used) == first
    anaya.time.go(minutes=1)
    again = anaya.phone.get("/api/child/choices").headers["set-cookie"]
    assert f"Max-Age={90 * 86400 - 3600}" in again and "HttpOnly" in again and "Secure" in again
    db.rollback()
    assert db.scalar(used) == first + timedelta(hours=1)


def test_old_sign_ins_are_forgotten_in_the_end(anaya_and_kabir, db):
    anaya, kabir = anaya_and_kabir
    anaya.time.go(hours=119 * 24)
    anaya.sign_in()
    mine = select(func.count()).select_from(ChildSession).where(ChildSession.child_id == anaya.me["id"])
    assert db.scalar(mine) == 2, "it can still say why it ended"
    anaya.time.go(hours=2 * 24)
    anaya.sign_in()
    db.rollback()
    assert db.scalar(mine) == 2
    # Nobody else's goes with hers.
    assert db.scalar(select(func.count()).select_from(ChildSession).where(ChildSession.child_id == kabir.me["id"])) == 1


def test_signing_out_ends_this_phone_only(anaya_and_kabir):
    anaya, _ = anaya_and_kabir
    other = anaya.another()
    anaya.sign_in(other)
    token = anaya.phone.cookies[COOKIE]
    assert anaya.phone.post("/api/child/sign-out").status_code == 204
    assert COOKIE not in anaya.phone.cookies
    assert anaya.is_in(other)
    # The number itself is dead, not only forgotten by one browser.
    said(anaya.another().get("/api/child/me", headers={"Cookie": f"{COOKIE}={token}"}), 401, "ENDED")


def test_whoever_was_signed_in_on_this_phone_before_is_not_any_more(anaya_and_kabir):
    """One phone, two children: one at a time."""
    anaya, kabir = anaya_and_kabir
    token = anaya.phone.cookies[COOKIE]
    kabir.sign_in(anaya.phone)
    assert anaya.phone.get("/api/child/me").json()["firstName"] == "Kabir"
    said(anaya.another().get("/api/child/me", headers={"Cookie": f"{COOKIE}={token}"}), 401, "ENDED")


# --- one child never meets another --------------------------------------------------


def test_the_lists_below_hold_every_child_s_route():
    assert len(CHILD_ROUTES) == 6 and len(WITH_A_CHILD) == 5


@pytest.mark.parametrize("route", WITH_A_CHILD, ids=lambda r: " ".join(r))
def test_a_page_opened_for_one_child_does_nothing_in_another_s_account(route, anaya_and_kabir, db):
    """W6. Anaya's page is still open. Kabir has signed in on the same phone."""
    anaya, kabir = anaya_and_kabir
    hers = anaya.me["id"]
    kabir.sign_in(anaya.phone)
    anaya.phone.headers["X-Krama-Child"] = hers
    before = everything_kept(db, hers), everything_kept(db, kabir.me["id"])
    said(ask(anaya.phone, *route), 409, "OTHER_CHILD")
    assert (everything_kept(db, hers), everything_kept(db, kabir.me["id"])) == before
    assert kabir.is_in(anaya.phone)


@pytest.mark.parametrize("route", WITH_A_CHILD, ids=lambda r: " ".join(r))
def test_naming_another_child_never_opens_the_other_account(route, anaya_and_kabir, db):
    """F1. The page's word is compared, and never believed. A child who isn't there
    gets the very same answer (F3)."""
    anaya, kabir = anaya_and_kabir
    before = everything_kept(db, kabir.me["id"])
    heard = set()
    for claimed in (kabir.me["id"], "00000000-0000-0000-0000-000000000000", "", "anaya.r"):
        anaya.phone.headers["X-Krama-Child"] = claimed
        heard.add(said(ask(anaya.phone, *route), 409, "OTHER_CHILD"))
    del anaya.phone.headers["X-Krama-Child"]
    heard.add(said(ask(anaya.phone, *route), 409, "OTHER_CHILD"))
    assert len(heard) == 1 and everything_kept(db, kabir.me["id"]) == before


@pytest.mark.parametrize("route", CHILD_ROUTES, ids=lambda r: " ".join(r))
def test_every_child_s_route_wants_a_child_s_sign_in_from_the_families_address(route, anaya_and_kabir, owner):
    anaya, _ = anaya_and_kabir
    claim = {"X-Krama-Child": anaya.me["id"]}
    said(ask(anaya.another(), *route, headers=claim), 401, "SIGNED_OUT")
    made_up = {**claim, "Cookie": f"{COOKIE}=never-given"}
    said(ask(anaya.another(), *route, headers=made_up), 401, "SIGNED_OUT")
    # From Krama Control's page, even with the child's own cookie.
    said(ask(anaya.phone, *route, headers={"Origin": CONTROL}), 403, "WRONG_ADDRESS")
    # And the staff cookie opens nothing here.
    theirs = {"Origin": FAMILIES, **claim}
    said(ask(owner.browser, *route, headers=theirs), 401, "SIGNED_OUT")


def test_a_child_s_cookie_opens_nothing_of_krama_s(anaya_and_kabir):
    phone = anaya_and_kabir[0].phone
    for path in ("/api/staff/me", "/api/control/people", "/api/control/courses"):
        said(phone.get(path), 403, "WRONG_ADDRESS")
        said(phone.get(path, headers=DESK), 401, "SIGNED_OUT")


def test_a_child_and_a_krama_person_can_be_signed_in_side_by_side(anaya_and_kabir, owner):
    anaya, _ = anaya_and_kabir
    one = TestClient(app, base_url="https://api.test")
    one.cookies.update({**dict(anaya.phone.cookies), **dict(owner.browser.cookies)})
    assert one.get("/api/child/me", headers=HOME).json()["firstName"] == "Anaya"
    assert one.get("/api/staff/me", headers=DESK).json()["signInName"] == owner.sign_in_name
    assert one.post("/api/child/sign-out", headers={**HOME, "X-Krama-Child": anaya.me["id"]}).status_code == 204
    assert one.get("/api/staff/me", headers=DESK).status_code == 200


def test_a_browser_may_send_what_a_child_s_page_sends(home):
    """A browser asks first, and no other test does: without the header on the list,
    every one of them passes and every real page fails."""
    asked = home.options(
        "/api/child/choices",
        headers={
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-krama-child,x-krama-home",
        },
    )
    assert asked.status_code == 200, asked.text
    allowed = asked.headers["access-control-allow-headers"].lower()
    assert "x-krama-child" in allowed and asked.headers["access-control-allow-credentials"] == "true"


def test_one_child_has_a_limit_of_their_own(anaya_and_kabir, monkeypatch):
    anaya, kabir = anaya_and_kabir
    monkeypatch.setitem(LIMITS, "child", Limit(3, 60))
    other = anaya.another()
    anaya.sign_in(other)
    for phone in (anaya.phone, other, anaya.phone):
        assert anaya.is_in(phone)
    said(other.get("/api/child/me"), 429, "TOO_FAST")
    assert kabir.is_in()


def test_signing_in_has_a_limit_for_a_network(add_family, monkeypatch):
    anaya, kabir = add_family()
    monkeypatch.setitem(LIMITS, "child sign-in", Limit(1, 60))
    assert anaya.sign_in().status_code == 200
    said(kabir.sign_in(), 429, "TOO_FAST")
    assert kabir.sign_in(kabir.another("198.51.100.4")).status_code == 200


# --- what the database itself refuses -------------------------------------------------


def as_owner(*steps):
    with owner_engine.begin() as db:
        for step in steps:
            db.execute(text(step))


A_PARENT = "insert into parents (id, name, is_test) values ('p', 'Meera', {})"
A_CHILD = (
    "insert into children (id, parent_id, first_name, board, class_level, opened_at, is_test, days_ahead) "
    "values ('c', 'p', 'Anaya', 'CBSE', '5', now(), {}, {})"
)
A_YES = (
    "insert into consents (child_id, about, said_yes, wording, adult_by, at) "
    "values ('c', '{}', {}, 'words', '{}', now())"
)


def a_yes(about="account", said_yes="true", adult_by="declared"):
    return A_YES.format(about, said_yes, adult_by)


def test_no_child_is_kept_without_a_yes_to_the_account():
    """D3, by the database itself, whoever writes. Asked when all of it is written."""
    mark_database("made-up")
    parent, child = A_PARENT.format("true"), A_CHILD.format("true", 0)
    for wrong in ([], [a_yes("buddy")], [a_yes(said_yes="false")]):
        with pytest.raises(IntegrityError, match="without a yes"):
            as_owner(parent, child, *wrong)
    as_owner(parent, child, a_yes())
    # A no that comes later is written down, and doesn't stop anything here.
    as_owner(a_yes(said_yes="false"))


def test_a_clock_of_its_own_is_only_for_a_made_up_child():
    mark_database("real")
    yes = a_yes(adult_by="a check")
    with pytest.raises(IntegrityError, match="days_ahead"):
        as_owner(A_PARENT.format("false"), A_CHILD.format("false", 7), yes)
    as_owner(A_PARENT.format("false"), A_CHILD.format("false", 0), yes)
    for days in (1, -1):
        with pytest.raises(IntegrityError, match="days_ahead"):
            as_owner(f"update children set days_ahead = {days}")


def test_a_real_child_has_no_made_up_parent():
    mark_database("made-up")
    with pytest.raises(IntegrityError, match="fk_children_parent_id_is_test"):
        as_owner(A_PARENT.format("true"), A_CHILD.format("false", 0), a_yes(adult_by="a check"))


@pytest.mark.parametrize(
    ("holds", "is_test"), [("made-up", "false"), ("real", "true"), (None, "true"), (None, "false")]
)
def test_a_parent_of_the_other_kind_is_refused(holds, is_test):
    """T4, T17, by the database itself: a real family in the trial's database would go
    with it in 30 days, and a made-up one among real ones is nobody's."""
    mark_database(holds)
    with pytest.raises(IntegrityError, match="parent of the other kind"):
        as_owner(A_PARENT.format(is_test))


def test_somebody_s_own_word_is_not_enough_for_a_real_child():
    """D3. How a real parent is checked is the lawyer's to say. Until then, not at all."""
    mark_database("real")
    parent, child = A_PARENT.format("false"), A_CHILD.format("false", 0)
    with pytest.raises(IntegrityError, match="nobody checked that this is an adult"):
        as_owner(parent, child, a_yes())
    as_owner(parent, child, a_yes(adult_by="a check"))
    with pytest.raises(IntegrityError, match="nobody checked that this is an adult"):
        as_owner(a_yes("buddy"))


@pytest.mark.parametrize(
    "sql",
    [
        "update children set is_test = false",
        "update children set parent_id = 'x'",
        "update parents set is_test = false",
        "update consents set said_yes = true",
        "delete from consents",
        "delete from children",
        "delete from child_sign_ins",
        "update child_sign_ins set sign_in_name = 'some.one'",
        "update child_sessions set child_id = 'x'",
    ],
)
def test_what_the_server_can_never_do_to_a_child(sql, anaya_and_kabir, db):
    with pytest.raises(ProgrammingError, match="permission denied"):
        db.execute(text(sql))


@pytest.mark.parametrize("name", ["abc", "Anaya", "1anaya", "anaya.", "an..aya", "anaya r", "a" * 21, ".anaya"])
def test_a_sign_in_name_has_one_shape(name, anaya_and_kabir):
    with pytest.raises(IntegrityError, match="sign_in_name") if len(name) < 21 else pytest.raises(Exception):
        as_owner(f"update child_sign_ins set sign_in_name = '{name}' where sign_in_name = 'anaya.r'")


def test_what_was_typed_is_never_part_of_the_command(db):
    """D1. When a command fails, Postgres writes it whole into a log of its own, which
    our filter never sees. So the words travel apart from it."""
    pid = db.scalar(text("select pg_backend_pid()"))
    db.execute(text("select cast(:said as text)"), {"said": "what a child wrote"})
    with owner_engine.connect() as watching:
        sent = watching.scalar(text("select query from pg_stat_activity where pid = :pid"), {"pid": pid})
    assert sent == "select cast($1 as text)"


# --- how the child likes to work --------------------------------------------------------


@pytest.fixture
def books(db):
    """Two subjects of Class 5, one of Class 6, and one of the other board."""
    ids = {}
    for board, level, subject, chapters in (
        ("CBSE", "5", "Mathematics", 3),
        ("CBSE", "5", "Science", 2),
        ("CBSE", "6", "Mathematics", 1),
        ("ICSE", "5", "Mathematics", 1),
    ):
        course = Course(board=board, class_level=level, subject=subject, name=f"{board} {level} {subject}")
        db.add(course)
        db.flush()
        made = [Chapter(course_id=course.id, code=f"CH{n}", number=n, title=f"{subject} {n}") for n in (1, 2, 3)]
        db.add_all(reversed(made[:chapters]))
        db.flush()
        ids[board, level, subject] = (course.id, [c.id for c in made[:chapters]])
    db.commit()
    return ids


def subject(books, *which, chapter=0, test_on=None):
    course, chapters = books[which]
    return {"courseId": course, "chapterId": chapters[chapter], "testOn": test_on}


def test_before_any_answer_a_child_sees_every_subject_of_the_class_and_no_other(anaya_and_kabir, books):
    got = anaya_and_kabir[0].phone.get("/api/child/choices").json()
    assert (got["language"], got["days"], got["minutes"]) == ("english", [1, 2, 3, 4, 5], 15)
    assert [(s["subject"], s["chapterId"], s["testOn"]) for s in got["subjects"]] == [
        ("Mathematics", None, None),
        ("Science", None, None),
    ]
    assert [c["title"] for c in got["subjects"][0]["chapters"]] == ["Mathematics 1", "Mathematics 2", "Mathematics 3"]


def test_a_subject_is_written_as_a_name(anaya_and_kabir, db):
    for subject in ("MATHEMATICS", "SOCIAL SCIENCE", "EVS", "Hindi"):
        course = Course(board="CBSE", class_level="5", subject=subject, name=subject)
        db.add(course)
        db.flush()
        db.add(Chapter(course_id=course.id, code="CH1", number=1, title="One"))
    db.commit()
    got = anaya_and_kabir[0].phone.get("/api/child/choices").json()["subjects"]
    assert {s["subject"] for s in got} == {"Mathematics", "Social Science", "EVS", "Hindi"}


def test_a_class_with_no_course_yet_is_no_fault(anaya_and_kabir):
    anaya = anaya_and_kabir[0]
    assert anaya.phone.get("/api/child/choices").json()["subjects"] == []
    assert anaya.phone.post("/api/child/choices", json=CHOICES).status_code == 200
    assert anaya.phone.get("/api/child/me").json()["met"] is True


def test_what_is_chosen_is_kept_and_is_there_on_another_phone(anaya_and_kabir, books):
    anaya, kabir = anaya_and_kabir
    soon = (clock.today() + timedelta(days=9)).isoformat()
    sent = {
        "language": "hinglish",
        "days": [6, 1, 1, 0],
        "minutes": 10,
        "subjects": [
            subject(books, "CBSE", "5", "Mathematics", chapter=1, test_on=soon),
            subject(books, "CBSE", "5", "Science"),
        ],
    }
    saved = anaya.phone.post("/api/child/choices", json=sent)
    assert saved.status_code == 200, saved.text
    other = anaya.another()
    anaya.sign_in(other)
    got = other.get("/api/child/choices").json()
    assert got == saved.json()
    assert (got["language"], got["days"], got["minutes"]) == ("hinglish", [0, 1, 6], 10)
    maths, science = got["subjects"]
    assert (maths["chapterId"], maths["testOn"]) == (sent["subjects"][0]["chapterId"], soon)
    assert (science["chapterId"], science["testOn"]) == (sent["subjects"][1]["chapterId"], None)
    # Nothing of it shows on her brother's side, who is in the same class.
    assert kabir.phone.get("/api/child/me").json()["met"] is False
    his = kabir.phone.get("/api/child/choices").json()
    assert (his["language"], his["minutes"]) == ("english", 15)
    assert [(s["chapterId"], s["testOn"]) for s in his["subjects"]] == [(None, None)] * 2


def test_choosing_again_changes_only_what_is_sent(anaya_and_kabir, books):
    phone = anaya_and_kabir[0].phone
    both = [subject(books, "CBSE", "5", "Mathematics"), subject(books, "CBSE", "5", "Science")]
    phone.post("/api/child/choices", json={**CHOICES, "subjects": both})
    moved = subject(books, "CBSE", "5", "Science", chapter=1)
    got = phone.post("/api/child/choices", json={**CHOICES, "minutes": 10, "subjects": [moved]}).json()
    assert got["minutes"] == 10
    assert [s["chapterId"] for s in got["subjects"]] == [both[0]["chapterId"], moved["chapterId"]]


def test_another_class_s_chapter_and_a_made_up_one_get_the_same_answer_and_nothing_is_kept(anaya_and_kabir, books, db):
    anaya = anaya_and_kabir[0]
    good = subject(books, "CBSE", "5", "Science")
    maths = books["CBSE", "5", "Mathematics"][0]
    heard = set()
    for wrong in (
        subject(books, "CBSE", "6", "Mathematics"),
        subject(books, "ICSE", "5", "Mathematics"),
        {"courseId": 999_999, "chapterId": None, "testOn": None},
        {"courseId": maths, "chapterId": 999_999, "testOn": None},
        {"courseId": maths, "chapterId": good["chapterId"], "testOn": None},
    ):
        got = anaya.phone.post("/api/child/choices", json={**CHOICES, "subjects": [good, wrong]})
        heard.add(said(got, 404, "NOT_FOUND"))
    assert len(heard) == 1
    assert not any(db.scalar(select(func.count()).select_from(t)) for t in (ChildChoices, ChildCourse))


@pytest.mark.parametrize(
    "wrong",
    [
        {"days": []},
        {"days": [7]},
        {"days": [-1, 2]},
        {"minutes": 60},
        {"language": "french"},
        {"childId": "somebody"},
        {"subjects": [{"courseId": 1, "chapterId": None, "testOn": None}] * 2},
    ],
)
def test_what_no_page_would_send_is_not_kept(wrong, anaya_and_kabir, db):
    said(anaya_and_kabir[0].phone.post("/api/child/choices", json={**CHOICES, **wrong}), 422, "NOT_READ")
    assert db.scalar(select(func.count()).select_from(ChildChoices)) == 0


def test_a_test_day_is_within_four_months_and_goes_when_it_is_over(anaya_and_kabir, books):
    anaya = anaya_and_kabir[0]

    def on(days):
        test_on = (clock.today() + timedelta(days=days)).isoformat()
        maths = subject(books, "CBSE", "5", "Mathematics", test_on=test_on)
        return anaya.phone.post("/api/child/choices", json={**CHOICES, "subjects": [maths]})

    said(on(121), 400, "TEST_TOO_FAR")
    assert on(120).json()["subjects"][0]["testOn"]
    assert on(-1).json()["subjects"][0]["testOn"] is None
    assert on(0).json()["subjects"][0]["testOn"] == clock.today().isoformat()
    anaya.time.go(hours=24)
    assert anaya.phone.get("/api/child/choices").json()["subjects"][0]["testOn"] is None


def test_the_day_is_india_s(anaya_and_kabir):
    """Half past six in the evening in London is already tomorrow here."""
    anaya = anaya_and_kabir[0]
    anaya.time.at = 1_800_037_799.0  # 23:59:59 in India on 15 January 2027
    assert anaya.phone.get("/api/child/me").json()["today"] == "2027-01-15"
    anaya.time.go(seconds=1)
    assert anaya.phone.get("/api/child/me").json()["today"] == "2027-01-16"


# --- a made-up child's own clock ----------------------------------------------------------


def test_a_made_up_child_goes_ahead_and_nobody_else_does(anaya_and_kabir):
    anaya, kabir = anaya_and_kabir
    today = clock.today()
    assert anaya.phone.post("/api/child/test/skip-ahead", json={"days": 7}).json()["today"] == str(today + timedelta(7))
    assert anaya.phone.post("/api/child/test/skip-ahead", json={"days": 1}).json()["today"] == str(today + timedelta(8))
    assert kabir.phone.get("/api/child/me").json()["today"] == str(today)
    for days in (0, -7, 30):
        said(anaya.phone.post("/api/child/test/skip-ahead", json={"days": days}), 422, "NOT_READ")


def test_going_ahead_signs_nobody_out(anaya_and_kabir):
    anaya = anaya_and_kabir[0]
    for _ in range(20):
        assert anaya.phone.post("/api/child/test/skip-ahead", json={"days": 7}).status_code == 200
    assert anaya.is_in()


def test_there_is_an_end_to_going_ahead(anaya_and_kabir, db):
    anaya = anaya_and_kabir[0]
    db.execute(text("update children set days_ahead = 998"))
    db.commit()
    got = anaya.phone.post("/api/child/test/skip-ahead", json={"days": 7}).json()["today"]
    assert got == str(clock.today() + timedelta(1000))


def test_starting_over_forgets_the_choices_and_the_clock_and_nothing_a_parent_said(anaya_and_kabir, db):
    anaya, kabir = anaya_and_kabir
    for kid in (anaya, kabir):
        kid.phone.post("/api/child/choices", json=CHOICES)
        kid.phone.post("/api/child/test/skip-ahead", json={"days": 7})
    his = everything_kept(db, kabir.me["id"])
    got = anaya.phone.post("/api/child/test/start-over").json()
    assert (got["met"], got["today"]) == (False, str(clock.today()))
    assert db.scalar(select(func.count()).select_from(Consent).where(Consent.child_id == anaya.me["id"])) == 2
    assert anaya.is_in() and everything_kept(db, kabir.me["id"]) == his


@pytest.mark.parametrize("path", ["/api/child/test/skip-ahead", "/api/child/test/start-over"])
def test_a_real_child_has_no_such_thing(path, anaya_and_kabir, db):
    anaya = anaya_and_kabir[0]
    anaya.phone.post("/api/child/choices", json=CHOICES)
    with owner_engine.begin() as owner:
        owner.execute(text("alter table children drop constraint fk_children_parent_id_is_test"))
        owner.execute(text("update children set is_test = false"))
    try:
        before = everything_kept(db, anaya.me["id"])
        said(ask(anaya.phone, "POST", path), 404, "NOT_FOUND")
        assert everything_kept(db, anaya.me["id"]) == before
        assert anaya.phone.get("/api/child/me").json()["isTest"] is False
    finally:
        with owner_engine.begin() as owner:
            owner.execute(text("update children set is_test = true"))
            owner.execute(
                text(
                    "alter table children add constraint fk_children_parent_id_is_test "
                    "foreign key (parent_id, is_test) references parents (id, is_test)"
                )
            )


def test_two_phones_at_once_come_one_after_another(anaya_and_kabir, db):
    """Ten taps on Skip Ahead are ten days."""
    anaya = anaya_and_kabir[0]
    start = threading.Barrier(5)

    def one(_):
        start.wait()
        return [anaya.phone.post("/api/child/test/skip-ahead", json={"days": 1}).status_code for _ in range(2)]

    with ThreadPoolExecutor(5) as pool:
        assert list(pool.map(one, range(5))) == [[200, 200]] * 5
    assert db.scalar(select(Child.days_ahead).where(Child.id == anaya.me["id"])) == 10


def test_the_same_phone_choosing_twice_at_once_keeps_one(anaya_and_kabir, db):
    anaya = anaya_and_kabir[0]
    start = threading.Barrier(4)

    def one(minutes):
        start.wait()
        return anaya.phone.post("/api/child/choices", json={**CHOICES, "minutes": minutes}).status_code

    with ThreadPoolExecutor(4) as pool:
        assert list(pool.map(one, (10, 15, 20, 10))) == [200] * 4
    assert db.scalar(select(func.count()).select_from(ChildChoices)) == 1


def test_what_a_child_reads_never_names_a_field_of_ours(anaya_and_kabir):
    got = anaya_and_kabir[0].phone.get("/api/child/me").json()
    assert not {"parentId", "signInName", "daysAhead", "passwordHash"} & set(got)
    assert date.fromisoformat(got["today"]) and keys.mark("child sign-in", "x") != keys.mark("staff sign-in", "x")
