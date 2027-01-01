"""What the server's secrets are used for. Each use has a key of its own, worked
out from one of the two, so what one makes means nothing to another.

If SECRET_KEY is ever lost or changed, everyone at Krama is signed out and their
authenticator can't be read. A new start code (scripts/staff.py) puts each right.

CONTACT_KEY seals how to reach a parent, and nothing can put that right: **if it is
lost, no parent can be written to again.** So it has a copy outside the server.
"""

import base64
import hashlib
import hmac
import json
from typing import Any

from cryptography.fernet import Fernet, InvalidToken

from app import clock
from app.config import settings


def _key(purpose: str) -> bytes:
    return hmac.digest(settings.secret_key.encode(), f"krama-home:{purpose}".encode(), hashlib.sha256)


def _box(purpose: str) -> Fernet:
    return Fernet(base64.urlsafe_b64encode(_key(purpose)))


def mark(purpose: str, value: str) -> str:
    """What is kept in place of a secret: the same value gives the same mark, and
    nobody without the key can go back from it, or try values one by one."""
    return hmac.new(_key(purpose), value.encode("utf-8", "surrogatepass"), hashlib.sha256).hexdigest()


def seal(purpose: str, data: dict[str, Any]) -> str:
    """Something the page carries between two steps. It can't read or change it."""
    return _box(purpose).encrypt_at_time(json.dumps(data).encode(), int(clock.seconds())).decode()


def unseal(purpose: str, sealed: str, seconds: int) -> dict[str, Any] | None:
    """None when it isn't ours, was made for another purpose, or is too old."""
    try:
        return json.loads(
            _box(purpose).decrypt_at_time(sealed.encode(), ttl=seconds, current_time=int(clock.seconds()))
        )
    except (InvalidToken, UnicodeError):
        return None


def lock_away(secret: str) -> str:
    return _box("kept secret").encrypt(secret.encode()).decode()


def take_out(kept: str) -> str:
    """Loud when it can't be read: that must never pass for "no second step"."""
    try:
        return _box("kept secret").decrypt(kept.encode()).decode()
    except InvalidToken:
        raise RuntimeError("A kept secret can't be read with this SECRET_KEY.") from None


# --- how to reach a parent --------------------------------------------------------

# Written in front of everything that is sealed, so that one day there can be a
# second key, and what the first one sealed can still be read.
KEY_NUMBER = "1"


def _contact_key(purpose: str) -> bytes:
    if not settings.contact_key:
        raise RuntimeError("CONTACT_KEY is not set.")
    return hmac.digest(settings.contact_key.encode(), f"krama-home:contact:{purpose}".encode(), hashlib.sha256)


def contact_mark(address: str) -> str:
    """Finds a parent by their email, without the email being there to read."""
    return hmac.new(_contact_key("mark"), address.encode(), hashlib.sha256).hexdigest()


def seal_contact(purpose: str, data: Any) -> str:
    box = Fernet(base64.urlsafe_b64encode(_contact_key(purpose)))
    return f"{KEY_NUMBER}:{box.encrypt(json.dumps(data, ensure_ascii=False).encode()).decode()}"


def open_contact(purpose: str, sealed: str) -> Any:
    """Loud when it can't be read, and never says what it was."""
    number, _, kept = sealed.partition(":")
    box = Fernet(base64.urlsafe_b64encode(_contact_key(purpose)))
    try:
        if number != KEY_NUMBER:
            raise InvalidToken
        return json.loads(box.decrypt(kept.encode()))
    except InvalidToken:
        raise RuntimeError("A contact can't be read with this CONTACT_KEY.") from None
