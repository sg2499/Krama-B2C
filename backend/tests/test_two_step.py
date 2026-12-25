"""Codes from an authenticator app, and the keys that keep things."""

import base64
from urllib.parse import unquote

import pytest

from app import keys, two_step

# RFC 6238, appendix B: the document's own secret and its own answers for SHA-1,
# the last six digits of its eight.
SECRET = base64.b32encode(b"12345678901234567890").decode()


@pytest.mark.parametrize(
    ("at", "code"),
    [
        (59, "287082"),
        (1111111109, "081804"),
        (1111111111, "050471"),
        (1234567890, "005924"),
        (2000000000, "279037"),
        (20000000000, "353130"),
    ],
)
def test_the_codes_are_the_ones_every_app_makes(time, at, code):
    assert two_step.code_at(SECRET, at // 30) == code
    time.at = at
    assert two_step.step_of(SECRET, code) == at // 30


def test_a_code_is_good_for_its_own_half_minute_and_one_on_each_side(time):
    step = int(time.at // 30)
    good = {n: two_step.step_of(SECRET, two_step.code_at(SECRET, step + n)) for n in range(-3, 4)}
    assert good == {-3: None, -2: None, -1: step - 1, 0: step, 1: step + 1, 2: None, 3: None}


def test_the_square_is_drawn_here_and_says_what_the_app_needs():
    secret = two_step.new_secret()
    assert len(base64.b32decode(secret)) == 20 and secret != two_step.new_secret()
    address = two_step.address_of(secret, "nila.g")
    assert unquote(address) == f"otpauth://totp/Krama Control:nila.g?secret={secret}&issuer=Krama Control"
    square = two_step.square_of(secret, "nila.g")
    assert square.startswith("data:image/svg+xml") and secret not in square


def test_back_up_codes_and_start_codes_can_be_read_out():
    codes = two_step.new_back_up_codes()
    assert len(set(codes)) == 10
    for code in [*codes, two_step.new_start_code()]:
        assert not set(code) & set("01ILO")
        assert two_step.plain(f"  {code.lower().replace('-', ' ')} ") == code.replace("-", "")
        assert not two_step.SIX_DIGITS.fullmatch(two_step.plain(code))


def test_what_is_kept_says_nothing_and_each_purpose_has_its_own_key():
    assert keys.mark("a", "same") == keys.mark("a", "same") != keys.mark("b", "same")
    kept = keys.lock_away(SECRET)
    assert SECRET not in kept and keys.take_out(kept) == SECRET
    sealed = keys.seal("a", {"x": 1})
    assert keys.unseal("a", sealed, 60) == {"x": 1}
    assert keys.unseal("b", sealed, 60) is None
    assert keys.unseal("a", sealed[:-4] + "AAAA", 60) is None and keys.unseal("a", "नहीं", 60) is None


def test_a_ticket_runs_out(time):
    sealed = keys.seal("a", {})
    time.go(seconds=60)
    assert keys.unseal("a", sealed, 60) == {}
    time.go(seconds=1)
    assert keys.unseal("a", sealed, 60) is None


def test_a_kept_secret_that_cant_be_read_is_loud():
    """Never "this person has no second step"."""
    with pytest.raises(RuntimeError, match="can't be read") as loud:
        keys.take_out(keys.seal("something else", {}))
    assert loud.value.__cause__ is None
