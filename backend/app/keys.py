"""What the server's one secret is used for. Each use has a key of its own,
worked out from SECRET_KEY, so what one makes means nothing to another.

If SECRET_KEY is ever lost or changed, everyone at Krama is signed out and their
authenticator can't be read. A new start code (scripts/staff.py) puts each right.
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
