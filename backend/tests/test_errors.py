"""Every error has a sentence for the person who reads it (U1)."""

import re
from pathlib import Path

import pytest
from fastapi import HTTPException, Request

from app.errors import WORDS, Refused, code_for, refuse, sentence, spoken_wait

# What a route fills in, and nothing else may be left open.
LEFT_OPEN = re.compile(r"\{(?:wait|left|free)\}")
CODE = "\n".join(p.read_text(encoding="utf-8") for p in Path("app").rglob("*.py"))


def test_a_route_can_only_refuse_with_a_code_that_has_words():
    used = set(re.findall(r"(?:refuse|failure)\((?:request, )?\"([A-Z_]+)\"", CODE))
    assert {"TOO_FAST", "WRONG_ADDRESS", "TOO_BIG", "BROKEN", "BUSY", "NOT_READ"} <= used
    assert used <= set(WORDS)
    with pytest.raises(KeyError):
        refuse("SOMETHING_NEW")


def test_nothing_raises_the_frameworks_own_error():
    assert not re.search(r"raise (?:Starlette)?HTTPException|status_code=[45]\d\d", CODE)


def test_the_framework_can_give_no_status_without_words():
    for status in range(400, 600):
        assert code_for(status) in WORDS
    assert code_for(418) == "NOT_READ" and code_for(599) == "BROKEN"


@pytest.mark.parametrize("code", list(WORDS))
def test_the_words_are_for_a_person(code):
    for words in filter(None, (WORDS[code].family, WORDS[code].staff)):
        assert len(words) > 30 and words.endswith(".")
        assert not re.search(r"[_{}]|\b(?:error|invalid|request|null|HTTP|API|\d{3})\b", LEFT_OPEN.sub("", words))
        assert "'" not in words, "the curly one, as on every page"
    if WORDS[code].family is None:
        return
    assert WORDS[code].family != WORDS[code].staff
    # A child or a parent is told what to do next.
    assert re.search(r"[Tt]ry|Open|open|Go back", WORDS[code].family)


@pytest.mark.parametrize(
    ("seconds", "said"),
    [
        (1, "a few seconds"),
        (12, "about 20 seconds"),
        (50, "about 50 seconds"),
        (55, "about a minute"),
        (61, "about 2 minutes"),
        (900, "about 15 minutes"),
        (3541, "about an hour"),
        (3601, "about 2 hours"),
    ],
)
def test_the_wait_is_said_and_never_too_short(seconds, said):
    assert spoken_wait(seconds) == said


@pytest.mark.parametrize("code", [c for c, w in WORDS.items() if re.search(r"\{(left|free)\}", w.family or "")])
def test_what_a_sentence_leaves_open_is_filled_in_wherever_it_is_used(code):
    wanted = set(re.findall(r"\{(left|free)\}", WORDS[code].family))
    # Each call of refuse() that can give this code, up to its last bracket.
    calls = [call for call in re.findall(r"refuse\((?:[^()]|\([^()]*\))*\)", CODE) if f'"{code}"' in call]
    assert calls and all(f"{name}=" in call for call in calls for name in wanted)


def test_refused_passes_through_the_framework():
    assert issubclass(Refused, HTTPException)


def test_a_code_with_no_words_for_a_family_is_used_only_where_no_family_can_be():
    only_staff = {code for code, words in WORDS.items() if words.family is None}
    assert len(only_staff) > 15
    for file in Path("app").rglob("*.py"):
        if file.name in ("staff.py", "staff_sign_in.py", "passwords.py", "errors.py"):
            continue
        if file.parent.name == "courses" and file.name in ("load.py", "routes.py", "sign_off.py", "chapter_routes.py"):
            continue
        if file.parent.name == "joining" and file.name == "control_routes.py":
            continue
        used = set(re.findall(r"\"([A-Z_]{4,})\"", file.read_text(encoding="utf-8")))
        assert not used & only_staff, file


def test_a_code_with_no_words_for_a_family_still_says_something():
    asked = Request({"type": "http", "headers": []})
    assert sentence(asked, "IDLE") == WORDS["IDLE"].staff
    assert sentence(asked, "BUSY") == WORDS["BUSY"].family


def test_only_not_being_signed_in_is_a_401():
    """The page covers itself on a 401. A wrong password must not do that."""
    signed_out = {code for code, words in WORDS.items() if words.status == 401}
    assert signed_out == {"SIGNED_OUT", "IDLE", "TWELVE_HOURS", "ENDED", "SWITCHED_OFF"} | {
        "NOT_USED",
        "LONG_AGO",
        "PASSWORD_CHANGED",
    }


def test_every_code_is_used_somewhere():
    for code in WORDS:
        assert CODE.count(f'"{code}"') > 1, code
