"""The one clock that sign-ins, codes and tries go by, so a test can move it."""

import time
from datetime import UTC, datetime


def seconds() -> float:
    return time.time()


def now() -> datetime:
    return datetime.fromtimestamp(seconds(), UTC)
