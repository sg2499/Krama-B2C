"""The copied marking is what the script wrote, letter for letter, and the script
takes nothing along that it wasn't told about."""

import json

import pytest

from scripts import copy_marker
from scripts.copy_marker import FILES, OURS, SOURCE, CantCopy

KEPT = json.loads(SOURCE.read_text("utf-8"))

# A small file with the shapes the school's has.
SCHOOL = '''"""What it is for."""
import re
from sqlalchemy import func
from app.models import Question

# A person's name.
LEAST, MOST = 1, 5
_SIGN = re.compile("#")  # and why


class Odd(ValueError):
    """Only words."""


def helper(text: str) -> bool:
    """More words."""
    # and more
    return bool(_SIGN.search(text)) and len(text) < MOST


def wanted(question: Question, text: str) -> bool:
    note = "# not a comment"
    return helper(text) or text == note  # said here


def unwanted(db):
    return db.query(func.count())
'''


def test_nobody_has_changed_the_copy():
    assert set(KEPT["files"]) == {ours for ours, _, _ in FILES}
    for name, facts in KEPT["files"].items():
        text = (OURS / name).read_text("utf-8")
        pieces, _ = copy_marker.pieces_of(text)
        changed = [piece for piece in pieces if copy_marker.mark_of(pieces[piece]) != facts["pieces"].get(piece)]
        assert changed == [], f"{name}: never change it here. Change it there and run scripts/copy_marker.py"
        assert list(pieces) == list(facts["pieces"]), name
        assert copy_marker.mark_of(text) == facts["file"], name


def test_the_shared_answers_are_of_the_same_commit():
    shared = json.loads((OURS.parent.parent / "tests" / "shared_answers.json").read_text("utf-8"))
    assert shared["commit"] == KEPT["commit"], "Run scripts/shared_answers.py too"


def test_the_folder_holds_nothing_else():
    ours = {"__init__.py", "question.py", "SOURCE.json"}
    assert {file.name for file in OURS.iterdir() if file.name != "__pycache__"} == ours | set(KEPT["files"])


def test_what_is_wanted_comes_with_all_it_needs_and_no_more():
    text, pieces = copy_marker.our_file(SCHOOL, ("wanted",))
    assert list(pieces) == ["LEAST, MOST", "_SIGN", "helper", "wanted"]
    assert (
        text
        == copy_marker.TOP
        + """
import re

from app.marking.question import Question

LEAST, MOST = 1, 5
_SIGN = re.compile("#")


def helper(text: str) -> bool:
    return bool(_SIGN.search(text)) and len(text) < MOST


def wanted(question: Question, text: str) -> bool:
    note = "# not a comment"
    return helper(text) or text == note
"""
    )


def test_the_words_go_and_the_code_stays():
    text, _ = copy_marker.our_file(SCHOOL, ("Odd",))
    assert "Only words" not in text and "class Odd(ValueError):\n    pass\n" in text


@pytest.mark.parametrize(
    ("wanted", "change", "why"),
    [
        ("unwanted", ("", ""), "from sqlalchemy import func"),
        ("gone", ("", ""), "'gone' is not there any more"),
        ("wanted", ("LEAST, MOST = 1, 5", "if True:\n    MOST = 5"), "a kind of line it doesn't know"),
        ("wanted", ("    note =", "    from app.models import Student\n    note ="), "from app.models import Student"),
        (
            "wanted",
            ("    note =", "    from app.models import Question\n    note ="),
            "from app.models import Question",
        ),
        ("wanted", ("class Odd(ValueError):", "def helper(text):"), "'helper' is there twice"),
    ],
)
def test_it_stops_at_what_it_was_not_told_about(wanted, change, why):
    with pytest.raises(CantCopy, match=why.replace("(", r"\(")):
        copy_marker.our_file(SCHOOL.replace(*change) if change[0] else SCHOOL, (wanted,))


def there(change=("", "")):
    """The school version's files as they would be: ours, with one change."""

    def read(path: str) -> str:
        name = path.rsplit("/", 1)[1]
        for ours, school, _ in FILES:
            if school == name:
                text = (OURS / ours).read_text("utf-8")
        for line, theirs in {ours: school for school, ours in copy_marker.OUTSIDE.items()}.items():
            text = text.replace(line + "\n", theirs + "\n")
        return text.replace(*change) if change[0] else text

    return read


@pytest.mark.parametrize(
    ("change", "said"),
    [
        (("", ""), "The marking is the same as the school version's"),
        (('BLANK_MEANS = ""', ""), "The marking is the same as the school version's"),
        (("(?<=[\\d)])\\s*x", "(?<=[\\d)])\\s*X"), "marker.py: _TIMES_LETTER_X was changed there"),
        (("def round_half_up(", "def round_up("), "units.py: round_up is new there"),
        (
            ("from html import escape\n", "from markupsafe import escape\n"),
            "'from markupsafe import escape', which is not",
        ),
        (("def answer_is_blank(", "def blank("), "'answer_is_blank' is not there any more"),
    ],
)
def test_a_change_in_the_school_version_is_named(capsys, change, said):
    copy_marker.run_compare(there(change))
    shown = capsys.readouterr().out
    assert said in shown
    assert ("::warning" in shown) is ("is the same" not in said)


def test_pieces_in_another_order_are_a_difference():
    """A line that runs once, such as a list being filled, can depend on it."""
    ours, theirs = ({"units.py": {"pieces": dict.fromkeys(names, "same")}} for names in ("ab", "ba"))
    assert copy_marker.differences(ours, ours) == []
    assert "another order" in copy_marker.differences(ours, theirs)[0]


def test_a_piece_that_lost_more_than_words_is_not_written(monkeypatch):
    real = copy_marker.without_comments
    monkeypatch.setattr(copy_marker, "without_comments", lambda text: real(text).replace("<", "<="))
    with pytest.raises(CantCopy, match="'helper' means something else"):
        copy_marker.our_file(SCHOOL, ("wanted",))


def test_a_school_version_that_cant_be_read_stops_nothing(capsys):
    def read(path: str) -> str:
        raise OSError("no network")

    copy_marker.run_compare(read)
    assert "::warning title=Marking::Could not compare" in capsys.readouterr().out
