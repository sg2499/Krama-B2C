"""Hands one email to the company that carries it. Nothing else here knows how
that is done, so another company is a change to this file alone.

What matters most is which of three things happened. The letter itself goes in
one step at the very end: whatever fails before it, nothing was sent; if the line
is lost during it, nobody can know.
"""

import smtplib
import ssl
from email.message import EmailMessage
from email.policy import SMTP
from email.utils import formataddr, formatdate

from app.config import Mail

PORT = 587
# For each step. All of them together stay well under outbox.STUCK_AFTER.
SECONDS = 20


class NotSent(Exception):
    """Certainly not sent, and worth another try."""


class Refused(Exception):
    """Certainly not sent, and never will be."""


class NotKnown(Exception):
    """It may have been sent."""


def _letter(mail: Mail, to: str, subject: str, body: str, number: str) -> bytes:
    letter = EmailMessage()
    letter["From"] = formataddr(("Krama Home", mail.sender))
    letter["To"] = to
    letter["Subject"] = subject
    letter["Date"] = formatdate()
    letter["Message-ID"] = f"<{number}@{mail.sender.partition('@')[2]}>"
    letter["Auto-Submitted"] = "auto-generated"
    letter.set_content(body)
    # With the line ends that mail is sent with. Some servers refuse any others.
    return letter.as_bytes(policy=SMTP)


def _check(answer: tuple[int, bytes]) -> None:
    """Only the number is kept: their sentence has the address in it."""
    code = answer[0]
    if code >= 500:
        raise Refused(str(code))
    if code >= 300:
        raise NotSent(str(code))


def send(mail: Mail, to: str, subject: str, body: str, number: str) -> None:
    letter = _letter(mail, to, subject, body, number)
    try:
        line = smtplib.SMTP(mail.host, PORT, timeout=SECONDS)
    except (smtplib.SMTPException, OSError) as error:
        raise NotSent(type(error).__name__) from None
    try:
        try:
            line.starttls(context=ssl.create_default_context())
            line.login(mail.name, mail.password)
            _check(line.mail(mail.sender))
            _check(line.rcpt(to))
        except (smtplib.SMTPException, OSError) as error:
            raise NotSent(type(error).__name__) from None
        try:
            answer = line.data(letter)
        except smtplib.SMTPDataError as error:
            # They said no before a word of it went out.
            _check((error.smtp_code, b""))
            raise NotSent(str(error.smtp_code)) from None
        except (smtplib.SMTPException, OSError) as error:
            raise NotKnown(type(error).__name__) from None
        _check(answer)
    finally:
        # Said politely or not, it changes nothing about the letter.
        line.close()
