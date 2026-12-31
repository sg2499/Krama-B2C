"""Marking an answer. The rules are the school version's own code (M1), copied by
scripts/copy_marker.py, and this is the only way in to them.

No AI marks a child's answer, and nothing here knows who the child is.
"""

import json
from pathlib import Path

from app.limits import LONGEST_ANSWER
from app.marking.figures import svg_for
from app.marking.marker import (
    UNIT_RULES,
    GradeResult,
    answer_blank_labels,
    answer_blanks,
    answer_instruction,
    answer_is_blank,
    answer_needs_unit,
    answer_unit_label,
)
from app.marking.marker import grade_answer_detail as _with_no_limit
from app.marking.question import Question
from app.marking.units import unit_code

__all__ = (
    "COMMIT",
    "UNIT_RULES",
    "GradeResult",
    "Question",
    "TooLong",
    "answer_blank_labels",
    "answer_blanks",
    "answer_instruction",
    "answer_is_blank",
    "answer_needs_unit",
    "answer_unit_label",
    "mark",
    "svg_for",
    "unit_code",
)


# Which marking this is: the school version's commit it was copied from.
COMMIT: str = json.loads(Path(__file__).with_name("SOURCE.json").read_text("utf-8"))["commit"]


class TooLong(ValueError):
    """A route let through an answer nobody could have meant."""


def mark(question: Question, answer: str | None) -> GradeResult:
    """Right or wrong, the marks, and a note when only the unit was at fault.

    is_correct is None for a question that would need a person to mark it. There is
    nobody here to do that, so such a question is never loaded (M6).
    """
    if len(answer or "") > LONGEST_ANSWER:
        raise TooLong
    return _with_no_limit(question, answer)
