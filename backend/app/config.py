"""Settings, read once when the server starts.

A setting that is missing or unsafe stops the server with a sentence that says
which one. It never says the value: this text goes to the hosting log (S10).
"""

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass, field

from dotenv import load_dotenv

SECRET_LENGTH = 32
# Anything that has ever been written down as an example is no secret.
_NOT_SECRETS = ("change-me", "changeme", "dev-secret", "example", "placeholder", "your-secret")
_POSTGRES = re.compile(r"^postgres(?:ql)?(?:\+psycopg2?)?://(.+)$")
_REAL_ORIGIN = re.compile(r"^https://[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$")
_LOCAL_ORIGIN = re.compile(r"^http://localhost:\d{2,5}$")
_MAIL_HOST = re.compile(r"^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$")
# Small letters, and nothing that could end a line of an email or begin another.
EMAIL = re.compile(r"[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9-]+\.)+[a-z]{2,}")


class UnsafeSettings(RuntimeError):
    """The server must not start."""


@dataclass(frozen=True)
class Mail:
    """Who carries our email, and who we may write to while families are made up."""

    host: str
    name: str = field(repr=False)
    password: str = field(repr=False)
    sender: str
    only_to: frozenset[str] = field(repr=False)


@dataclass(frozen=True)
class Settings:
    database_url: str = field(repr=False)
    secret_key: str = field(repr=False)
    # The only two addresses whose pages may call this server.
    families_origin: str
    control_origin: str
    development: bool
    build: str
    # Without these two the server runs, and nobody can join (app/joining/gate.py).
    contact_key: str | None = field(default=None, repr=False)
    mail: Mail | None = None


def read_settings(env: Mapping[str, str]) -> Settings:
    def given(name: str) -> str:
        value = (env.get(name) or "").strip()
        if not value:
            raise UnsafeSettings(f"{name} is not set. The server will not start without it.")
        return value

    # Only the exact word counts. Anything else, or nothing, is the real thing.
    development = (env.get("ENVIRONMENT") or "").strip() == "development"

    address = _POSTGRES.match(given("DATABASE_URL"))
    if not address:
        raise UnsafeSettings("DATABASE_URL is not a Postgres address. Krama Home runs on Postgres only.")

    def secret(name: str) -> str:
        value = given(name)
        if len(value) < SECRET_LENGTH or len(set(value)) < 12:
            raise UnsafeSettings(
                f"{name} is too short or too simple. It needs {SECRET_LENGTH} random characters or more."
            )
        if any(word in value.lower() for word in _NOT_SECRETS):
            raise UnsafeSettings(f"{name} is an example, not a secret. Set a real one.")
        return value

    secret_key = secret("SECRET_KEY")
    contact_key = secret("CONTACT_KEY") if (env.get("CONTACT_KEY") or "").strip() else None
    if contact_key == secret_key:
        raise UnsafeSettings("CONTACT_KEY must not be the same as SECRET_KEY.")

    def origin(name: str) -> str:
        value = given(name)
        if _REAL_ORIGIN.match(value) or (development and _LOCAL_ORIGIN.match(value)):
            return value
        raise UnsafeSettings(f"{name} must be one exact https address, with nothing after it.")

    families, control = origin("FAMILIES_ORIGIN"), origin("CONTROL_ORIGIN")
    if families == control:
        raise UnsafeSettings("FAMILIES_ORIGIN and CONTROL_ORIGIN must be two different addresses.")

    # Render sets this to the commit it built.
    commit = env.get("RENDER_GIT_COMMIT") or ""
    return Settings(
        # The driver is named, whatever the address says. This one sends what was typed
        # apart from the command, so a command that fails is written in Postgres's
        # own log without it. The older one put the words into the command.
        database_url=f"postgresql+psycopg://{address.group(1)}",
        secret_key=secret_key,
        families_origin=families,
        control_origin=control,
        development=development,
        build=commit[:7] if re.fullmatch(r"[0-9a-f]{40}", commit) else "local",
        contact_key=contact_key,
        mail=_mail(env),
    )


def _mail(env: Mapping[str, str]) -> Mail | None:
    """All of it, or none: half of it would only fail later, one parent at a time."""
    host, name, password, sender, only_to = (
        (env.get(f"EMAIL_{part}") or "").strip() for part in ("HOST", "NAME", "PASSWORD", "FROM", "ONLY_TO")
    )
    if not (_MAIL_HOST.match(host) and name and password and EMAIL.fullmatch(sender)):
        return None
    listed = (address.lower() for address in re.split(r"[\s,;]+", only_to))
    return Mail(host, name, password, sender, frozenset(a for a in listed if EMAIL.fullmatch(a)))


load_dotenv()
settings = read_settings(os.environ)
