"""The one clock that sign-ins, codes and tries go by, so a test can move it."""

import time
from datetime import UTC, date, datetime, timedelta, timezone

# Every day a family reads is a day in India, whatever its phone thinks.
INDIA = timezone(timedelta(hours=5, minutes=30))


def seconds() -> float:
    return time.time()


def now() -> datetime:
    return datetime.fromtimestamp(seconds(), UTC)


def today() -> date:
    return now().astimezone(INDIA).date()
