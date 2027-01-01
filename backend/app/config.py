"""Settings, read once when the server starts.

A setting that is missing or unsafe stops the server with a sentence that says
which one. It never says the value: this text goes to the hosting log (S10).
"""

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass

from dotenv import load_dotenv

SECRET_LENGTH = 32
# Anything that has ever been written down as an example is no secret.
_NOT_SECRETS = ("change-me", "changeme", "dev-secret", "example", "placeholder", "your-secret")
_POSTGRES = re.compile(r"^postgres(?:ql)?(?:\+psycopg2?)?://(.+)$")
_REAL_ORIGIN = re.compile(r"^https://[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$")
_LOCAL_ORIGIN = re.compile(r"^http://localhost:\d{2,5}$")


class UnsafeSettings(RuntimeError):
    """The server must not start."""


@dataclass(frozen=True)
class Settings:
    database_url: str
    secret_key: str
    # The only two addresses whose pages may call this server.
    families_origin: str
    control_origin: str
    development: bool
    build: str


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

    secret = given("SECRET_KEY")
    if len(secret) < SECRET_LENGTH or len(set(secret)) < 12:
        raise UnsafeSettings(
            f"SECRET_KEY is too short or too simple. It needs {SECRET_LENGTH} random characters or more."
        )
    if any(word in secret.lower() for word in _NOT_SECRETS):
        raise UnsafeSettings("SECRET_KEY is an example, not a secret. Set a real one.")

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
        secret_key=secret,
        families_origin=families,
        control_origin=control,
        development=development,
        build=commit[:7] if re.fullmatch(r"[0-9a-f]{40}", commit) else "local",
    )


load_dotenv()
settings = read_settings(os.environ)
