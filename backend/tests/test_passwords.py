"""Which passwords may be chosen, and how the checks wait their turn (S4)."""

import threading
import time as real_time
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text

from app import passwords
from app.database import SessionLocal, engine
from app.errors import Refused


@pytest.mark.parametrize(
    ("password", "wrong"),
    [
        ("seven green kettles sing", None),
        ("सात हरी केतलियाँ गाती", None),
        ("k7#Qd9!vLp2x", None),
        ("elevenchars", "PASSWORD_SHORT"),
        ("            ", "PASSWORD_COMMON"),
        ("aaaaaaaaaaaaaaaa", "PASSWORD_COMMON"),
        ("abababababab", "PASSWORD_COMMON"),
        ("password1234", "PASSWORD_COMMON"),
        ("Password123456!", "PASSWORD_COMMON"),
        ("krama krama krama", "PASSWORD_COMMON"),
        ("qwertyqwerty12", "PASSWORD_COMMON"),
        ("Nila.G likes tea and rain", "PASSWORD_HAS_NAME"),
        ("long words " * 20, "PASSWORD_LONG"),
    ],
)
def test_what_may_be_chosen(password, wrong):
    assert passwords.problem_with(password, "nila.g") == wrong


def test_a_password_is_kept_as_argon2id_and_never_twice_the_same(db):
    one, two = passwords.keep(db, "seven green kettles"), passwords.keep(db, "seven green kettles")
    assert one.startswith("$argon2id$") and one != two
    assert passwords.matches(db, "seven green kettles", one)
    assert not passwords.matches(db, "seven green kettle", one)
    # Nothing is cut short: the school's kind reads only the first 72 letters.
    long = "x1 " * 60
    assert not passwords.matches(db, long + "a", passwords.keep(db, long + "b"))


def test_the_same_letters_from_another_keyboard_are_the_same(db):
    assert passwords.matches(db, "cafe\u0301 at nine", passwords.keep(db, "caf\u00e9 at nine"))


def test_with_nothing_to_compare_it_does_the_same_work_and_says_no(db, monkeypatch):
    done = []
    real = passwords._hasher

    class Counted:
        def verify(self, kept, typed):
            done.append(kept.split("$")[:4])
            return real.verify(kept, typed)

    kept = passwords.keep(db, "seven green kettles")
    monkeypatch.setattr(passwords, "_hasher", Counted())
    assert not passwords.matches(db, "seven green kettles", None)
    assert not passwords.matches(db, "nobody has this password", None), "its own words let nobody in"
    assert not passwords.matches(db, "wrong", kept)
    assert len(done) == 3 and done[0] == done[1] == done[2], "one check each, all of one cost"


def test_no_connection_is_held_while_a_password_is_worked_on(monkeypatch):
    held = []

    class Looks:
        def verify(self, kept, typed):
            held.append(engine.pool.checkedout())

        def hash(self, typed):
            held.append(engine.pool.checkedout())

    monkeypatch.setattr(passwords, "_hasher", Looks())
    with SessionLocal() as db:
        db.execute(text("select 1"))
        assert engine.pool.checkedout() == 1
        passwords.matches(db, "x", "y")
        db.execute(text("select 1"))
        passwords.keep(db, "x")
    assert held == [0, 0]


def test_one_at_a_time_and_past_the_queue_it_is_busy_at_once(monkeypatch):
    now, most, go = [0], [0], threading.Event()

    class Slow:
        def verify(self, kept, typed):
            now[0] += 1
            most[0] = max(most[0], now[0])
            go.wait(5)
            now[0] -= 1

    monkeypatch.setattr(passwords, "_hasher", Slow())

    def one(_):
        with SessionLocal() as db:
            try:
                return passwords.matches(db, "x", "y")
            except Refused as no:
                return no.code

    room = passwords.WAITING_AT_MOST + 1
    with ThreadPoolExecutor(room + 5) as pool:
        waiting = [pool.submit(one, n) for n in range(room)]
        while passwords._queue._value:
            real_time.sleep(0.01)
        began = real_time.monotonic()
        assert [one(n) for n in range(3)] == ["SIGN_IN_BUSY"] * 3
        assert real_time.monotonic() - began < 1
        go.set()
        assert [w.result() for w in waiting] == [True] * room
    assert most[0] == 1
    assert one(0) is True, "every place in the queue is given back"


def test_one_that_never_gets_its_turn_is_told_so(monkeypatch, db):
    monkeypatch.setattr(passwords, "WAIT_SECONDS", 0.05)
    with passwords._turn, pytest.raises(Refused) as no:
        passwords.matches(db, "x", None)
    assert no.value.code == "SIGN_IN_BUSY"
    assert passwords._queue._value == passwords.WAITING_AT_MOST + 1


def test_the_queue_leaves_threads_for_everyone_else():
    assert passwords.WAITING_AT_MOST + 1 <= 25, "the server has forty"
