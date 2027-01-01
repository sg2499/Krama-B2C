"""The server starts only with real settings, and never says a value (S10)."""

import secrets

import pytest

from app.config import UnsafeSettings, read_settings

GOOD = {
    "DATABASE_URL": "postgresql://someone:pass%40word@db.internal/krama",
    "SECRET_KEY": secrets.token_urlsafe(48),
    "FAMILIES_ORIGIN": "https://home.krama.example",
    "CONTROL_ORIGIN": "https://control.home.krama.example",
}


def test_real_settings_start():
    got = read_settings(GOOD)
    assert got.database_url == "postgresql+psycopg://someone:pass%40word@db.internal/krama"
    assert (got.development, got.build) == (False, "local")
    assert read_settings({**GOOD, "DATABASE_URL": "postgres://a@b/c"}).database_url == "postgresql+psycopg://a@b/c"
    assert read_settings({**GOOD, "RENDER_GIT_COMMIT": "7f1f439b28d2491c9dfe35dce9679c0900506543"}).build == "7f1f439"


@pytest.mark.parametrize("said", ["postgres", "postgresql", "postgresql+psycopg2", "postgresql+psycopg"])
def test_the_driver_is_ours_whatever_the_address_says(said):
    """This one keeps what was typed out of Postgres's own log. Our checks on GitHub
    still write the older name."""
    assert read_settings({**GOOD, "DATABASE_URL": f"{said}://a@b/c"}).database_url == "postgresql+psycopg://a@b/c"


@pytest.mark.parametrize("name", list(GOOD))
@pytest.mark.parametrize("value", [None, "", "   "])
def test_a_missing_one_stops_it(name, value):
    env = {k: v for k, v in GOOD.items() if k != name} | ({} if value is None else {name: value})
    with pytest.raises(UnsafeSettings, match=name):
        read_settings(env)


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("SECRET_KEY", "tiny-9"),
        ("SECRET_KEY", "a" * 64),
        ("SECRET_KEY", "abcabcabc" * 8),
        ("SECRET_KEY", "dev-secret-change-me-0123456789-ABCDEFGH"),
        ("SECRET_KEY", "this-is-an-EXAMPLE-key-0123456789-qwertyuiop"),
        ("DATABASE_URL", "sqlite:///./krama.db"),
        ("DATABASE_URL", "mysql://a:b@c/d"),
        ("FAMILIES_ORIGIN", "http://home.krama.example"),
        ("FAMILIES_ORIGIN", "https://home.krama.example/"),
        ("FAMILIES_ORIGIN", "https://*.krama.example"),
        ("FAMILIES_ORIGIN", "https://home.krama.example,https://other.example"),
        ("FAMILIES_ORIGIN", "*"),
        ("FAMILIES_ORIGIN", "http://localhost:3000"),
        ("CONTROL_ORIGIN", GOOD["FAMILIES_ORIGIN"]),
    ],
)
def test_an_unsafe_one_stops_it_and_is_not_repeated(name, value):
    with pytest.raises(UnsafeSettings) as said:
        read_settings({**GOOD, name: value})
    assert name in str(said.value)
    assert value not in str(said.value)


def test_this_computer_is_allowed_only_when_told_so_exactly():
    local = {**GOOD, "FAMILIES_ORIGIN": "http://localhost:3000"}
    assert read_settings({**local, "ENVIRONMENT": "development"}).development
    for almost in ["Development", "dev", "true", "developments"]:
        with pytest.raises(UnsafeSettings):
            read_settings({**local, "ENVIRONMENT": almost})
