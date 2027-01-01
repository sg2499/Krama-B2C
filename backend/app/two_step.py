"""The second step of signing in: a code from an authenticator app, or one of
ten back-up codes. The code is the standard one every such app makes (RFC 6238),
and the tests run that document's own examples."""

import base64
import hashlib
import hmac
import re
import secrets
from urllib.parse import quote

import segno

from app import clock

STEP_SECONDS = 30
BACK_UP_CODES = 10
SIX_DIGITS = re.compile(r"[0-9]{6}")
# No 0/O and no 1/I/L: these are read off a screen or a piece of paper.
_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode()


def code_at(secret: str, step: int) -> str:
    made = hmac.digest(base64.b32decode(secret), step.to_bytes(8, "big"), hashlib.sha1)
    at = made[-1] & 15
    return f"{(int.from_bytes(made[at : at + 4], 'big') & 0x7FFFFFFF) % 1_000_000:06d}"


def step_of(secret: str, typed: str) -> int | None:
    """Which half-minute this code belongs to: now, or the one on either side,
    for a phone whose clock is a little out. The code's own half-minute, not the
    server's, or one typed early could be used again (the school's A-014)."""
    now = int(clock.seconds() // STEP_SECONDS)
    found = None
    for step in (now - 1, now, now + 1):
        if hmac.compare_digest(code_at(secret, step).encode(), typed.encode()):
            found = step
    return found


def address_of(secret: str, sign_in_name: str) -> str:
    """What the square holds. The app files it under Krama Control."""
    label = quote(f"Krama Control:{sign_in_name}")
    return f"otpauth://totp/{label}?secret={secret}&issuer={quote('Krama Control')}"


def square_of(secret: str, sign_in_name: str) -> str:
    """Drawn here, so the secret goes to no other company to be drawn."""
    return segno.make(address_of(secret, sign_in_name), error="m").svg_data_uri(scale=5, border=4, light="white")


def _made_up(groups: int) -> str:
    return "-".join("".join(secrets.choice(_LETTERS) for _ in range(4)) for _ in range(groups))


def new_start_code() -> str:
    return _made_up(5)


def new_invitation_code() -> str:
    return _made_up(4)


def new_back_up_codes() -> list[str]:
    return [_made_up(3) for _ in range(BACK_UP_CODES)]


def plain(typed: str) -> str:
    """As it is compared: spaces, dashes and small letters make no difference."""
    return re.sub(r"[^0-9A-Z]", "", typed.upper())
