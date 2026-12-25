"""Every error this server can give, and what the person who reads it is told.

One table. A route can only refuse with a code that is in it, so an error
without a sentence can't be written (U1). A child or a parent reads `family`; a
person at Krama reads `staff`. A sentence says what happened and what to do
next. It holds no name of a field, a route or a table.
"""

import math
from dataclasses import dataclass
from typing import NoReturn

from fastapi import HTTPException, Request

from app.config import settings


@dataclass(frozen=True)
class Words:
    status: int
    family: str
    staff: str


WORDS: dict[str, Words] = {
    "NOT_FOUND": Words(
        404,
        "We can’t find that. Go back and open it again.",
        "That isn’t in Krama Control. It may have been removed. Open the list again.",
    ),
    "NOT_ALLOWED_HERE": Words(
        405,
        "That can’t be done from this page. Go back and try from the start.",
        "The server has no such action. Reload the page, then try again.",
    ),
    "NOT_READ": Words(
        422,
        "That didn’t reach us properly. Open the page again, then try once more.",
        "The server couldn’t read that, so nothing was changed. Reload the page, then try again.",
    ),
    "TOO_BIG": Words(
        413,
        "That is too long to send. Make it shorter, then try again.",
        "That is too long for the server, so nothing was changed. Make it shorter, then try again.",
    ),
    "WRONG_ADDRESS": Words(
        403,
        "This page can’t use Krama Home. Open Krama Home from its own address.",
        "This page can’t use Krama Control. Open Krama Control from its own address.",
    ),
    "TOO_FAST": Words(
        429,
        "That was a lot in a short time. Please wait {wait}, then try again.",
        "Too many calls came from your network. Wait {wait}, then try again.",
    ),
    "BUSY": Words(
        503,
        "Krama Home is very busy right now. Please try again in a minute.",
        "The server is too busy, or can’t reach its database. Try again in a minute. If it goes on, read its log.",
    ),
    "BROKEN": Words(
        500,
        "Something went wrong on our side, not yours. Please try again in a moment.",
        "The server made a mistake. Check whether this was done before you try again. The reference below is in its log.",
    ),
}

# What the framework itself can answer, before any route of ours runs.
_FRAMEWORK = {404: "NOT_FOUND", 405: "NOT_ALLOWED_HERE", 413: "TOO_BIG", 429: "TOO_FAST", 503: "BUSY"}


class Refused(HTTPException):
    """Raised by refuse(). It is an HTTPException, so FastAPI lets it through
    from inside its own reading of a request."""

    def __init__(self, code: str, retry_after: int | None = None) -> None:
        super().__init__(status_code=WORDS[code].status)
        self.code = code
        self.retry_after = retry_after


def refuse(code: str, retry_after: int | None = None) -> NoReturn:
    raise Refused(code, retry_after)


def code_for(status: int) -> str:
    return _FRAMEWORK.get(status, "BROKEN" if status >= 500 else "NOT_READ")


def spoken_wait(seconds: int) -> str:
    """Rounded up, so a person who waits that long is let through."""
    if seconds <= 5:
        return "a few seconds"
    if seconds <= 50:
        return f"about {math.ceil(seconds / 10) * 10} seconds"
    if seconds <= 60:
        return "about a minute"
    minutes = math.ceil(seconds / 60)
    if minutes < 60:
        return f"about {minutes} minutes"
    hours = math.ceil(minutes / 60)
    return "about an hour" if hours == 1 else f"about {hours} hours"


def sentence(request: Request, code: str, retry_after: int | None = None) -> str:
    words = WORDS[code]
    text = words.staff if request.headers.get("origin") == settings.control_origin else words.family
    return text.replace("{wait}", spoken_wait(retry_after or 60))
