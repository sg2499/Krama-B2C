"""What a question's wording tells a script. Nothing here changes a word of it."""

import hashlib
import json
import re
from math import gcd
from typing import Any

# An author's own label, left at the front: "Colours — practice variation 13: ..."
# or "Drill 2: ...". A clock time is not one: "A bus leaves at 4:30."
_LABELS = (
    re.compile(r"^.{0,60}?\bpractice variation \d+:\s*", re.IGNORECASE),
    re.compile(r"^[A-Z][A-Za-z ,\-–—]+ \d+:(?!\d)\s+"),
)
_NUMBER = re.compile(r"\d[\d,./]*")
_SIMPLEST = re.compile(r"simplest|simplify|lowest terms", re.IGNORECASE)


def label_of(stem: str) -> str:
    """The label at the front, or nothing."""
    rest = stem
    for label in _LABELS:
        rest = label.sub("", rest)
    return stem[: len(stem) - len(rest)].strip()


def _plain(words: str) -> str:
    return re.sub(r"\W+", " ", words.lower()).strip()


def _without_label(stem: str) -> str:
    return stem[len(label_of(stem)) :]


def kind_of(stem: str) -> str:
    """The same for the same question with new numbers."""
    shape = _plain(_NUMBER.sub(" 0 ", _without_label(stem)))
    return hashlib.sha256(shape.encode()).hexdigest()[:16]


def right_answer(content: dict[str, Any]) -> str:
    """In words, also where the key is only the letter of an option."""
    key = content["correct_answer"].strip()
    if content["question_type"] == "Single Select":
        return (content.get(f"option_{key.lower()}") or key).strip()
    return key


def says_again(content: dict[str, Any]) -> tuple[str, str, str]:
    """Two questions of one skill with the same of this are one question, asked twice."""
    drawn = content["figure"] or ""
    try:
        drawn = drawn and json.dumps(json.loads(drawn), sort_keys=True)
    except ValueError:
        pass  # It can't be drawn, and the loader says so (file.py).
    return _plain(_without_label(content["stem"])), right_answer(content).lower(), drawn


# --- what a person should look at -------------------------------------------------


def _holds(words: str, answer: str) -> bool:
    return re.search(rf"(?<![\w.,/:]){re.escape(answer.lower())}(?![\w/:]|[.,]\d)", words.lower()) is not None


def answer_in_question(content: dict[str, Any]) -> bool:
    """Nothing is left out: "Finish the sentence: Every robin is a bird."
    A question that asks, leaves a blank or offers a choice may name its answer."""
    stem, answer = content["stem"], right_answer(content)
    if content["question_type"] != "Text Entry" or re.search(r"[?_□…]|\bor\b", stem):
        return False
    # A number or a place on a grid is often one of those the question gives.
    return re.fullmatch(r"[A-Za-z][A-Za-z -]{3,}", answer) is not None and _holds(stem, answer)


def answer_in_hint(content: dict[str, Any]) -> bool:
    if content["question_type"] == "Single Select":
        return False
    answer = right_answer(content)
    return len(answer) > 2 and not _holds(content["stem"], answer) and _holds(content["hint"] or "", answer)


def not_simplest(content: dict[str, Any]) -> bool:
    """Simplest form is asked for, and a fraction that isn't is taken as right."""
    if content["question_type"] == "Single Select" or not _SIMPLEST.search(content["stem"]):
        return False
    for form in (content["accepted_variants"] or "").split("|"):
        fraction = re.fullmatch(r"\s*(\d+)\s*/\s*0*([1-9]\d*)\s*", form)
        if fraction and gcd(int(fraction[1]), int(fraction[2])) > 1:
            return True
    return False


def worth_a_look(content: dict[str, Any]) -> list[str]:
    """What a script can see. None of it stops anything: a person decides."""
    found = {
        "label": bool(label_of(content["stem"])),
        "answer in question": answer_in_question(content),
        "answer in hint": answer_in_hint(content),
        "not simplest": not_simplest(content),
    }
    return [name for name, is_so in found.items() if is_so]
