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
        "That was too many wrong passwords. Wait {wait}, then try again with your parent.",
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
    # --- joining ---
    "JOINING_CLOSED": Words(
        403,
        "Krama Home isn’t taking new families just now, so nothing was saved. Please try again another day.",
        "Joining is closed, so nothing was saved.",
    ),
    "JOINING_GONE": Words(
        409,
        "What you typed was kept for a day and has gone now. Open the first step and begin again.",
        "That joining is over, and what was typed has been wiped.",
    ),
    "JOINED_ALREADY": Words(
        409,
        "This account is open already, so nothing was changed. Go to Sign In to open it.",
        "That account was opened already, so nothing was changed.",
    ),
    "STEP_BEFORE": Words(
        409,
        "A step before this one isn’t finished, so nothing was saved. Go back to it, then come on from there.",
        "A step before that one isn’t finished, so nothing was saved.",
    ),
    "INVITATION_NEEDED": Words(
        400,
        "Krama Home is open by invitation just now. Type the code you were given, then try again.",
        "That needs an invitation, and there was none.",
    ),
    "INVITATION_WRONG": Words(
        400,
        "We can’t use that invitation. Each one works once, for 14 days. Check the code, then try again.",
        "That invitation is used, over, taken back, or was never made.",
    ),
    "INVITATION_GONE": Words(
        409,
        "Your invitation was used for another child, or taken back, while you were joining. "
        "Ask for a new one, then open the first step again.",
        "That invitation was used or taken back meanwhile, so no account was opened.",
    ),
    "TOO_MANY_INVITATIONS": Words(
        429,
        "That was too many codes that don’t work. Wait {wait}, then try again with the one you were given.",
        "Too many wrong invitations came from that network. Wait {wait}.",
    ),
    "NAME_ODD": Words(
        400,
        "A name here has only letters, and 60 of them at most. Take out any numbers or signs, then try again.",
        "That name has something in it that isn’t a letter, or is too long.",
    ),
    "EMAIL_ODD": Words(
        400,
        "That doesn’t look like a full email address. It should read like name@example.com. Check it, then try again.",
        "That isn’t a full email address, so nothing was saved.",
    ),
    "EMAIL_NOT_LISTED": Words(
        400,
        "Krama Home is still being tried out, and can write only to the addresses it was given. "
        "Ask the person who invited you to add yours, then try again.",
        "That address isn’t on the list set on the server, so nothing was sent.",
    ),
    "TOO_MANY_EMAILS": Words(
        429,
        "We have sent as many codes as we can for now. Look in your spam folder, or wait {wait}, then try again.",
        "As many codes as allowed have been sent there. Wait {wait}.",
    ),
    "CODE_JUST_SENT": Words(
        429,
        "A code is on its way already. Give it {wait}, and look in your spam folder too. Then try again.",
        "A code was sent a moment ago. Wait {wait}.",
    ),
    "JOIN_CODE_WRONG": Words(
        400,
        "That code doesn’t match the one we sent. Check the email, then try again.",
        "That code doesn’t match the one that was sent.",
    ),
    "JOIN_CODE_NEARLY_OVER": Words(
        400,
        "That code doesn’t match the one we sent. Check the email, then try again. You have {left} left.",
        "That code doesn’t match the one that was sent. {left} left.",
    ),
    "JOIN_CODE_OVER": Words(
        400,
        "That code has stopped working. Send a new code, then try again with the new one.",
        "That code is used, over, or had five wrong tries.",
    ),
    "WORDING_CHANGED": Words(
        409,
        "The words on this page have changed since you opened it, so your answer wasn’t saved. "
        "Open the page again and read them, then answer.",
        "The wording has changed since that page was opened, so the answer wasn’t saved.",
    ),
    "CLASS_CLOSED": Words(
        400,
        "That class isn’t open yet. Choose one that is, then try again.",
        "That class has no course yet, so nothing was saved.",
    ),
    "SIGN_IN_NAME_ODD": Words(
        400,
        "A sign-in name has 4 to 20 small letters, numbers or single dots, and begins with a letter. "
        "Change it, then try again.",
        "That can’t be a child’s sign-in name.",
    ),
    "SIGN_IN_NAME_TAKEN": Words(
        409,
        "That sign-in name is taken. Try one of these, which are free: {free}.",
        "That sign-in name is somebody’s already.",
    ),
    "TOO_MANY_NAMES": Words(
        429,
        "Those were ten sign-in names, and we can’t look up any more. Open the first step and begin again.",
        "That joining has tried ten sign-in names.",
    ),
    "CHILD_PASSWORD_SHORT": Words(
        400,
        "That password is too short. Try three short words, 10 letters or more in all.",
        "That password is too short for a child’s account.",
    ),
    "CHILD_PASSWORD_LONG": Words(
        400,
        "That password is too long. Keep it to 64 letters, then try again.",
        "That password is too long for a child’s account.",
    ),
    "CHILD_PASSWORD_NUMBERS": Words(
        400,
        "Numbers alone are easy to guess. Use words as well, then try again.",
        "That password is only numbers, which are easy to guess.",
    ),
    "CHILD_PASSWORD_EASY": Words(
        400,
        "That password is easy to guess. Try three short words that don’t belong together.",
        "That password is too easy to guess for a child’s account.",
    ),
    "CHILD_PASSWORD_NAME": Words(
        400,
        "That password has your child’s name or sign-in name in it, which people guess first. Leave it out, then try again.",
        "That password has the child’s own name in it.",
    ),
    # --- joining, in Krama Control ---
    "JOINING_NOT_READY": Words(
        409, None, "Joining can’t be opened yet. The page says what is missing. Nothing was changed."
    ),
    "SWITCH_SAME": Words(409, None, "It is set to that already. Nothing was done a second time."),
    "INVITATION_OVER": Words(
        409, None, "That invitation is used, over or taken back already. Nothing was done a second time."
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

    def __init__(self, code: str, retry_after: int | None = None, **fill: str) -> None:
        super().__init__(status_code=WORDS[code].status)
        self.code = code
        self.retry_after = retry_after
        self.fill = fill


def refuse(code: str, retry_after: int | None = None, **fill: str) -> NoReturn:
    """What a sentence leaves open is given here by name. Only words of ours: never
    what somebody typed."""
    raise Refused(code, retry_after, **fill)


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


def sentence(request: Request, code: str, retry_after: int | None = None, **fill: str) -> str:
    words = WORDS[code]
    from_control = request.headers.get("origin") == settings.control_origin
    text = words.staff if from_control or words.family is None else words.family
    for name, said in {"wait": spoken_wait(retry_after or 60), **fill}.items():
        text = text.replace("{" + name + "}", said)
    return text
