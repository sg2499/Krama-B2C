"""Passwords: which may be chosen, how one is kept, and how one is checked.

A check is slow on purpose. One runs at a time, the rest wait their turn, and
nobody holds a database connection while waiting (S4). The school version learnt
that when forty children signed in together: each check slowed the others down,
and the connections ran out.
"""

import re
import threading
import unicodedata
from collections.abc import Iterator
from contextlib import contextmanager

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy.orm import Session

from app.errors import refuse

SHORTEST, LONGEST = 12, 200
CHILD_SHORTEST, CHILD_LONGEST = 10, 64
# Each one waiting holds one of the server's forty threads.
WAITING_AT_MOST, WAIT_SECONDS = 20, 20.0
# Of those, how many can be families. A crowd at their door never fills Krama's.
FAMILIES_AT_MOST = 15

# Argon2id. The cost is written into each hash, so it can be raised later and
# the old ones still work. One check takes 226 thousandths of a second on Render's
# half a processor, timed there on 25 Dec 2026. So about four people a second can
# sign in. That is enough for children too: each one signs in about once a fortnight.
_hasher = PasswordHasher(time_cost=3, memory_cost=32 * 1024, parallelism=1)
_NOBODYS = _hasher.hash("nobody has this password")

_turn = threading.Lock()
_queue = threading.BoundedSemaphore(WAITING_AT_MOST + 1)
_families = threading.BoundedSemaphore(FAMILIES_AT_MOST)

# What people choose first when they are asked for something long.
_COMMON = (
    "password", "passw0rd", "qwerty", "asdfgh", "zxcvbn", "1qaz2wsx", "letmein", "welcome", "iloveyou",
    "admin", "krama", "zetta", "123456", "abcdef", "changeme",
)  # fmt: skip


@contextmanager
def _my_turn(family: bool = False) -> Iterator[None]:
    if not family:
        with _in_line():
            yield
        return
    if not _families.acquire(blocking=False):
        refuse("SIGN_IN_BUSY")
    try:
        with _in_line():
            yield
    finally:
        _families.release()


@contextmanager
def _in_line() -> Iterator[None]:
    if not _queue.acquire(blocking=False):
        refuse("SIGN_IN_BUSY")
    try:
        if not _turn.acquire(timeout=WAIT_SECONDS):
            refuse("SIGN_IN_BUSY")
        try:
            yield
        finally:
            _turn.release()
    finally:
        _queue.release()


def _as_typed(password: str) -> str:
    """The same letters typed on two keyboards can be two different texts."""
    return unicodedata.normalize("NFC", password)


def matches(db: Session, typed: str, kept: str | None, family: bool = False) -> bool:
    """Takes the session to hand its connection back first. With no password to
    compare with, it does the same work and says no, so the time tells nobody
    which names are real (S2)."""
    db.rollback()
    with _my_turn(family):
        try:
            _hasher.verify(kept or _NOBODYS, _as_typed(typed))
        except VerifyMismatchError:
            return False
    return kept is not None


def keep(db: Session, password: str, family: bool = False) -> str:
    db.rollback()
    with _my_turn(family):
        return _hasher.hash(_as_typed(password))


def problem_with(password: str, sign_in_name: str) -> str | None:
    """The code of what is wrong with a chosen password, or None."""
    password = _as_typed(password)
    if len(password) < SHORTEST:
        return "PASSWORD_SHORT"
    if len(password) > LONGEST:
        return "PASSWORD_LONG"
    low = password.lower()
    if sign_in_name.lower() in low:
        return "PASSWORD_HAS_NAME"
    # What is left once the usual words are taken out has to stand by itself.
    rest = low
    for word in _COMMON:
        rest = rest.replace(word, "")
    if len(set(rest)) < 6:
        return "PASSWORD_COMMON"
    return None


_EASY = re.compile("password|qwerty|abcdefg|letmein|iloveyou|krama|123456")


def problem_with_a_child_s(password: str, first_name: str, sign_in_name: str) -> str | None:
    """The same rules as the page's (frontend/lib/join.ts), and this is the one that
    counts. Both are held to one list of examples, tests/child_passwords.json."""
    password = _as_typed(password)
    if len(password) < CHILD_SHORTEST:
        return "CHILD_PASSWORD_SHORT"
    if len(password) > CHILD_LONGEST:
        return "CHILD_PASSWORD_LONG"
    if re.fullmatch(r"[0-9\s+-]+", password):
        return "CHILD_PASSWORD_NUMBERS"
    low = password.lower()
    if _EASY.search(low) or len(set(low)) < 5:
        return "CHILD_PASSWORD_EASY"
    own = (_as_typed(name).strip().lower() for name in (first_name, sign_in_name))
    return "CHILD_PASSWORD_NAME" if any(len(name) > 2 and name in low for name in own) else None
