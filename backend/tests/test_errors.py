"""Every error has a sentence for the person who reads it (U1)."""

import re
from pathlib import Path

import pytest
from fastapi import HTTPException

from app.errors import WORDS, Refused, code_for, refuse, spoken_wait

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
    for words in (WORDS[code].family, WORDS[code].staff):
        assert len(words) > 30 and words.endswith(".")
        assert not re.search(r"[_{}]|\b(?:error|invalid|request|null|HTTP|API|\d{3})\b", words.replace("{wait}", ""))
        assert "'" not in words, "the curly one, as on every page"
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


def test_refused_passes_through_the_framework():
    assert issubclass(Refused, HTTPException)
