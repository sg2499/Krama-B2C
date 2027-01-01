"""Every error this server can give, and what the person who reads it is told.

One table. A route can only refuse with a code that is in it, so an error
without a sentence can't be written (U1). A child or a parent reads `family`; a
person at Krama reads `staff`. A sentence says what happened and what to do
next. It holds no name of a field, a route or a table.

`family` is None where only Krama's own people can get there: those routes
answer no page but Krama Control's.
"""

import math
from dataclasses import dataclass
from typing import NoReturn

from fastapi import HTTPException, Request

from app.config import settings


@dataclass(frozen=True)
class Words:
    status: int
    family: str | None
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
    # --- signing in to Krama Control ---
    "SIGN_IN_WRONG": Words(
        400,
        "That sign-in name and password don’t go together. Check both, then try again.",
        "That name and password don’t match. Check both, then try again. If you were given a start code, use it instead.",
    ),
    "SIGN_IN_BUSY": Words(
        503,
        "Many children are signing in right now. Wait half a minute, then try again.",
        "Many passwords are being checked right now, so yours was not. Wait half a minute, then try again.",
    ),
    "TOO_MANY_PASSWORDS": Words(
        429,
        "That was too many wrong passwords. Wait {wait}, then try again. Your parent can check it with you.",
        "That is too many wrong passwords for this name from your network. Wait {wait}, then try again.",
    ),
    "TOO_MANY_CODES": Words(
        429,
        None,
        "That is too many wrong codes. Wait {wait}, then try again.",
    ),
    "CODE_WRONG": Words(
        400,
        None,
        "That code doesn’t match. Type the one your authenticator app shows now, or a back-up code you haven’t used.",
    ),
    "NEW_CODE_WRONG": Words(
        400,
        None,
        "That code doesn’t match. In your authenticator app, find Krama Control as you have just added it, and type its code.",
    ),
    "CODE_USED": Words(
        400,
        None,
        "That code has been used already. Wait for the next one in your authenticator app, then type it.",
    ),
    "START_CODE_WRONG": Words(
        400,
        None,
        "That name and start code don’t match, or the code has run out. Check both, or ask for a new start code.",
    ),
    "START_AGAIN": Words(
        400,
        None,
        "That took too long, or something changed meanwhile. Nothing was saved. Start again from the first step.",
    ),
    "PASSWORD_WRONG": Words(400, None, "That isn’t your password now. Nothing was changed. Type it again."),
    "PASSWORD_SHORT": Words(400, None, "That password is too short. Use 12 letters, numbers or spaces, or more."),
    "PASSWORD_LONG": Words(400, None, "That password is too long to keep. Choose a shorter one."),
    "PASSWORD_COMMON": Words(400, None, "That password is easy to guess. Choose a few words that don’t go together."),
    "PASSWORD_HAS_NAME": Words(400, None, "That password holds your sign-in name. Choose one that doesn’t."),
    "PASSWORD_SAME": Words(400, None, "That is the password you have now. Choose a new one."),
    # --- being signed in: only these are a 401, so the page can tell ---
    "SIGNED_OUT": Words(
        401,
        "Nobody is signed in here. Sign in to open Krama Home.",
        "You are not signed in to Krama Control. Sign in to go on.",
    ),
    "IDLE": Words(401, None, "Krama Control wasn’t used for a while. Sign in again."),
    "TWELVE_HOURS": Words(401, None, "A sign-in lasts 12 hours at most, and yours is over. Sign in again."),
    "ENDED": Words(
        401,
        "You were signed out. Sign in to open Krama Home again.",
        "This sign-in was ended, here or on another device. Sign in again.",
    ),
    "SWITCHED_OFF": Words(401, None, "Your sign-in to Krama Control is switched off. Ask an Owner about it."),
    "NOT_YOURS": Words(403, None, "This part of Krama Control is not in your role. Ask an Owner if you need it."),
    # --- a child who is signed in ---
    "NOT_USED": Words(
        401,
        "Krama Home wasn’t opened here for a while, so you were signed out. Sign in to open it again.",
        "This child’s sign-in ended because it wasn’t used.",
    ),
    "LONG_AGO": Words(
        401,
        "Krama Home asks for your password again now and then, and today is the day. Sign in to open it.",
        "This child’s sign-in ended because it was old.",
    ),
    "PASSWORD_CHANGED": Words(
        401,
        "Your password was changed, so the old one has stopped. Sign in with the new one to open Krama Home.",
        "This child’s sign-in ended because the password was changed.",
    ),
    "OTHER_CHILD": Words(
        409,
        "Somebody else is signed in here now, so nothing was changed. Open Krama Home again to go on.",
        "Another child is signed in there now, so nothing was changed.",
    ),
    "TEST_TOO_FAR": Words(
        400,
        "That test is a long way off. Choose a day in the next four months, then try again.",
        "That test day is too far away, so nothing was changed.",
    ),
    # --- loading questions ---
    "FILE_NOT_OURS": Words(
        400,
        None,
        "That isn’t a question file from Curriculum Studio, or it was changed after it was made. Nothing was read. "
        "Choose the file the export wrote, or run the export again.",
    ),
    "FILE_BUSY": Words(503, None, "Another file is being read right now. Wait half a minute, then try again."),
    "FILE_GONE": Words(
        404, None, "That file isn’t waiting any more: another was sent, or it was put away. Nothing was loaded by this."
    ),
    "FILE_LOADED": Words(409, None, "That file is loaded already. Nothing was done a second time."),
    "FILE_STOPPED": Words(409, None, "That file can’t be loaded. Its report says why. Nothing was changed."),
    "FILE_NOTHING_NEW": Words(409, None, "Everything in that file is here already, so there was nothing to load."),
    "FILE_OLD_REPORT": Words(
        409,
        None,
        "Something here has changed since that report was made, so it is no longer true. Nothing was loaded. "
        "Send the file again to get a new report.",
    ),
    "FILE_NOT_TRIED": Words(409, None, "Do the dry run first. Nothing was loaded."),
    "FILE_UNDONE": Words(
        500,
        None,
        "The questions didn’t come out as the report said, so all of it was undone. Nothing was loaded. "
        "The reference below is in the server’s log.",
    ),
    # --- a chapter and its questions ---
    "REASON_SHORT": Words(400, None, "Write in a few words why. Change History keeps it. Nothing was changed."),
    "SEEN_CHANGED": Words(
        409,
        None,
        "This has changed since your page was opened, so nothing was done. Look at what is here now, then decide.",
    ),
    "SIGN_OFF_EMPTY": Words(409, None, "This chapter has no question that could be signed off. Nothing was done."),
    "SIGN_OFF_SAME": Words(409, None, "These very questions are signed off already, so nothing was done."),
    "SIGN_OFF_NOT_READ": Words(
        409,
        None,
        "Some skills of this chapter are not ticked as read, or have changed since they were. Nothing was signed off.",
    ),
    "SIGN_OFF_SHORT": Words(
        409,
        None,
        "This chapter is open, and one of its skills would no longer have enough questions. Nothing was signed off. "
        "Close the chapter first, or load more questions.",
    ),
    "CHAPTER_NOT_SIGNED": Words(409, None, "This chapter isn’t signed off yet, so it can’t be opened."),
    "CHAPTER_SHORT": Words(
        409, None, "This chapter can’t be opened: some of its skills don’t have enough signed-off questions."
    ),
    "CHAPTER_OPEN": Words(409, None, "This chapter is open already. Nothing was done a second time."),
    "CHAPTER_CLOSED": Words(409, None, "This chapter is closed already. Nothing was done a second time."),
    "QUESTION_OUT": Words(409, None, "That question is taken back already. Nothing was done a second time."),
    "QUESTION_IN": Words(409, None, "That question isn’t taken back, so there was nothing to bring back."),
    "QUESTION_NOT_READY": Words(
        409,
        None,
        "Curriculum Studio hasn’t approved that question again, or it can’t be used as it is. Put it right there, "
        "then load a new file.",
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
    from_control = request.headers.get("origin") == settings.control_origin
    text = words.staff if from_control or words.family is None else words.family
    return text.replace("{wait}", spoken_wait(retry_after or 60))
