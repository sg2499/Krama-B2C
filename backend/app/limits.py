"""Every limit on how often something may be done, and how long an answer may be.
One place (R4).

LIMITS is counted in this process's memory. That is right while one process
serves everybody. Before a second one is started, those counts have to move to
the database. TRIES is counted there already (app/tries.py).
"""

import math
import threading
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Request

from app.errors import refuse
from app.network import network_of


@dataclass(frozen=True)
class Limit:
    times: int
    seconds: int


LIMITS: dict[str, Limit] = {
    # Any call at all, from one network. High, because many homes on one mobile
    # company can share an address. A child who is signed in has a count of their own.
    "everything": Limit(600, 60),
    "faults": Limit(20, 60),
    # Every step of signing in to Krama Control, whoever the name is.
    "staff sign-in": Limit(20, 60),
    # A child signing in. Higher than Krama's, for the same shared addresses.
    "child sign-in": Limit(60, 60),
    # Every step of joining, before anybody is signed in.
    "joining": Limit(60, 60),
    # Everything one signed-in child does, on every phone together.
    "child": Limit(120, 60),
    # A new password, a new phone, new back-up codes.
    "staff security": Limit(10, 60),
    # Counted before the file is taken in, so nobody can fill the memory with them.
    "question file": Limit(6, 60),
    # Reading, signing off, opening, closing, taking back and bringing back.
    "course change": Limit(60, 60),
}

# How many tries at a secret, and then how long to wait from the last one.
TRIES: dict[str, Limit] = {
    # For one name from one network, so nobody can shut a person out from
    # somewhere else (S3).
    "password": Limit(5, 15 * 60),
    "child password": Limit(5, 15 * 60),
    "start code": Limit(5, 15 * 60),
    "code": Limit(5, 15 * 60),
    # For one person from everywhere together. It takes the right password first.
    "code from everywhere": Limit(15, 60 * 60),
    # An invitation is far too long to guess. This keeps anybody from trying.
    "invitation": Limit(10, 15 * 60),
    # Codes we email, so that nobody can fill a stranger's inbox, or earn five more
    # guesses at a code for ever. For one address, whoever asks; then for one network.
    "emailed code": Limit(5, 60 * 60),
    "emailed code in a day": Limit(10, 24 * 60 * 60),
    "emailed code by network": Limit(20, 60 * 60),
}

# The longest answer a child may send, in letters. The longest right answer in Class 5
# has 59. Marking slows down fast on a long one: 200 letters take a thousandth of a
# second, 16,000 took ten seconds and kept everybody else waiting.
LONGEST_ANSWER = 200


class Counter:
    """How many times each one did this in the last while."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._lock = threading.Lock()
        self._seen: dict[tuple[str, str], deque[float]] = {}
        self._swept = clock()

    def wait(self, name: str, who: str) -> int:
        """0 when it may go on, and it is counted. Otherwise the seconds to wait,
        and it isn't counted, so asking again never makes the wait longer."""
        limit, now = LIMITS[name], self._clock()
        with self._lock:
            self._sweep(now)
            times = self._seen.setdefault((name, who), deque())
            while times and times[0] <= now - limit.seconds:
                times.popleft()
            if len(times) >= limit.times:
                return max(1, math.ceil(times[0] + limit.seconds - now))
            times.append(now)
            return 0

    def _sweep(self, now: float) -> None:
        """Forgets those who have gone, so the list can't grow without end."""
        if now - self._swept < 60:
            return
        self._swept = now
        for key in [k for k, times in self._seen.items() if not times or times[-1] <= now - LIMITS[k[0]].seconds]:
            del self._seen[key]

    def forget(self) -> None:
        with self._lock:
            self._seen.clear()


counter = Counter()


def limited(name: str) -> Callable[[Request], None]:
    """For a route: Depends(limited("faults"))."""
    assert name in LIMITS, name

    def check(request: Request) -> None:
        wait = counter.wait(name, network_of(request))
        if wait:
            refuse("TOO_FAST", retry_after=wait)

    return check
