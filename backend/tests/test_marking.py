"""Marking, through the one way in. The rules are the school version's, and the
shared list holds what the school version's own code says of each answer (M1)."""

import ast
import hashlib
import json
from pathlib import Path

import pytest

from app import marking
from app.limits import LONGEST_ANSWER
from app.marking import Question, TooLong, mark

APP = Path(marking.__file__).resolve().parent.parent
SHARED = json.loads((Path(__file__).parent / "shared_answers.json").read_text("utf-8"))
ANSWERS = [(one["question"], *answer) for one in SHARED["questions"] for answer in one["answers"]]

# The least a question can say of itself. The school's tests leave some of it out.
PLAIN = {"stem": None, "auto_gradable": None}


def question(**fields) -> Question:
    return Question(**{**PLAIN, **fields})


def simple(key: str, kind: str = "Numeric Entry", **fields) -> Question:
    return question(question_type=kind, correct_answer=key, marks=1, auto_gradable=True, **fields)


def test_every_shared_answer_gets_the_school_s_verdict():
    wrong = []
    for fields, answer, right, marks, note in ANSWERS:
        got = mark(question(**fields), answer)
        if (got.is_correct, got.score, got.note) != (right, marks, note):
            wrong.append(f"{fields['correct_answer']!r}, answered {answer!r}: {got}, and there {right, marks, note}")
    assert wrong == []


def test_every_shared_question_gets_the_same_answer_box():
    for one in SHARED["questions"]:
        asked = question(**one["question"])
        assert {name: getattr(marking, name)(asked) for name in one["box"]} == one["box"], one["question"]


def test_every_shared_drawing_is_drawn_the_same():
    for figure, print_ in SHARED["drawings"]:
        svg = marking.svg_for(simple("1", figure=figure if isinstance(figure, str) else json.dumps(figure)))
        assert hashlib.sha256(svg.encode()).hexdigest()[:16] == print_, figure


def test_the_shared_list_covers_every_kind_of_verdict():
    """So that it can't shrink to a few easy ones without anybody noticing."""
    assert len(ANSWERS) >= 500 and len(SHARED["drawings"]) >= 5
    assert {(right, note) for _, _, right, _, note in ANSWERS} == {
        (True, None), (False, None), (None, None), (False, "WRONG_UNIT"), (False, "UNIT_MISSING"),
    }  # fmt: skip
    assert {fields["question_type"] for fields, *_ in ANSWERS} == {
        "Numeric Entry", "Text Entry", "Ordering", "Single Select", "Multi Select", "Constructed Response",
    }  # fmt: skip


# The families of the school version's marking faults, each once by hand (A-003 to
# A-006, A-028), so that they are still held if the list above is ever made again.
@pytest.mark.parametrize(
    ("asked", "right", "wrong"),
    [
        (simple("24, 30", "Text Entry"), "24,30", "2430"),
        (simple("Down 9", "Text Entry"), "down 9", "9"),
        (simple("Angle 90; turns 3", "Text Entry"), "90;3", "3;90"),
        (simple("n = 14", "Text Entry"), "14", "m = 14"),
        (simple("2:5", "Text Entry"), "2 : 5", "5:2"),
        (simple("6:15 p.m.", "Text Entry"), "6:15pm", "6:15"),
        (simple("22", stem="Tuli rides 14 km and then 8 km. How far is that?"), "22 kms", "22 km/h"),
        (simple("1,00,000"), "100000", "10000"),
    ],
)
def test_the_faults_the_school_version_had_are_not_here(asked, right, wrong):
    assert mark(asked, right).is_correct is True
    assert mark(asked, wrong).is_correct is False


def test_a_wrong_unit_is_told_apart_from_a_wrong_number():
    """M2."""
    asked = simple("85", unit_rule="REQUIRED", answer_unit="cm")
    assert mark(asked, "85 cm") == marking.GradeResult(True, 1)
    assert mark(asked, "85 m") == marking.GradeResult(False, 0, "WRONG_UNIT")
    assert mark(asked, "85") == marking.GradeResult(False, 0, "UNIT_MISSING")
    assert mark(asked, "84 cm") == marking.GradeResult(False, 0)


def test_a_question_nobody_said_can_be_marked_is_not_marked():
    """M6. There is no person here to mark it either, so it is never loaded."""
    with pytest.raises(TypeError, match="auto_gradable"):
        Question(question_type="Numeric Entry", stem=None, correct_answer="4", marks=1)
    assert mark(question(question_type="Numeric Entry", correct_answer="4", marks=1), "4").is_correct is None


def test_an_answer_nobody_could_mean_is_not_marked():
    asked = simple("1")
    assert mark(asked, "1" * LONGEST_ANSWER).is_correct is False
    for answer in ("1" * (LONGEST_ANSWER + 1), " " * 20_000, "^(" * 8_000):
        with pytest.raises(TooLong):
            mark(asked, answer)


def test_there_is_room_for_any_answer_a_child_could_mean():
    """The longest right one in Class 5 has 59 letters, and they can be typed with spaces."""
    long = "one hundred and twenty-three million four hundred thousand and fifty-six tiles in all"
    assert mark(simple(long, "Text Entry"), long.replace(" ", "  ")).is_correct is True


def test_no_new_typed_form_is_accepted_yet():
    """M7. It waits for the Academic Reviewer, and goes into both products together."""
    assert mark(simple("121;1"), "121 r 1").is_correct is False


def test_there_is_one_way_in():
    """Another way in would have no longest answer."""
    for file in APP.rglob("*.py"):
        if file.parent.name == "marking":
            continue
        for node in ast.walk(ast.parse(file.read_text("utf-8"))):
            module = getattr(node, "module", None) or ""
            names = (
                {one.name for one in getattr(node, "names", [])}
                if isinstance(node, ast.Import | ast.ImportFrom)
                else set()
            )
            assert not module.startswith("app.marking."), file.name
            assert not any(name.startswith("app.marking.") for name in names), file.name
            assert not (module == "app.marking" and names - set(marking.__all__)), file.name
