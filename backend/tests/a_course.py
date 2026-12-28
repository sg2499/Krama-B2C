"""A made-up course with every shape the real one has, and no question of it."""

import copy
import gzip
import json
from typing import Any

SKILL = {
    "status": "PUBLISHED",
    "estimated_minutes": None,
    "learning_outcome": "Made up.",
    "prerequisite_note": None,
    "priority_misconception": None,
    "reviewed_notes": [{"tag_key": "made-up", "shown_note": None, "next_step": None, "status": "APPROVED"}],
}
QUESTION = {
    "status": "APPROVED", "sent_back_at": None, "approval": {"by": "not recorded", "route": None, "at": None},
    "option_a": None, "option_b": None, "option_c": None, "option_d": None, "shuffle_options": False,
    "accepted_variants": None, "response_format": "Integer", "answer_unit": None, "unit_rule": None,
    "allow_unit_conversion": False, "numeric_tolerance": None, "decimal_places": None, "unit_mark": None,
    "marks": 1, "auto_gradable": True, "figure": None, "hint": "Look at it again.", "explanation": "It is so.",
    "needs_a_person": False, "is_repeat": False, "repeat_of": None, "media_required": "None", "upload_rule": None,
    "assignment_code": "A", "competency": "Fluency", "difficulty": 1, "misconception_tag": None,
    "quality_flags": None, "quality_status": "UNVERIFIED", "time_seconds": 60,
}  # fmt: skip
GRID = json.dumps({"type": "grid", "rows": 2, "cols": 3, "shaded": [[0, 1], [1, 2]]})
SHAPE = json.dumps({"type": "shape", "shape": "square", "lines": []})
ROW = json.dumps({"type": "row", "items": [{"caption": "A", "figure": json.loads(GRID)}]})


def ask(code: str, stage: str, stem: str, answer: str, kind: str = "Numeric Entry", **more: Any) -> dict[str, Any]:
    return {
        **QUESTION,
        "code": code,
        "stage": stage,
        "stem": stem,
        "correct_answer": answer,
        "question_type": kind,
        **more,
    }


def choice(code: str, stage: str, stem: str, options: str, answer: str, kind: str = "Single Select", **more: Any):
    a, b, c, d = options.split("|")
    return ask(
        code, stage, stem, answer, kind, option_a=a, option_b=b, option_c=c, option_d=d, shuffle_options=True, **more
    )


def full(prefix: str) -> list[dict[str, Any]]:
    """Thirteen that fill every step just as they were written, of every shape."""
    return [
        ask(f"{prefix}-Q01", "Diagnostic", "Add 2 and 3.", "5"),
        ask(f"{prefix}-Q02", "Diagnostic", "Add 4 and 3.", "7"),
        choice(f"{prefix}-Q03", "Guided Practice", "Which is the most?", "1|2|3|4", "D"),
        choice(f"{prefix}-Q04", "Fluency", "Which of these are even?", "1|2|3|4", "B,D", "Multi Select"),
        ask(f"{prefix}-Q05", "Fluency", "Put 3, 1 and 2 in order, the least first.", "1;2;3", "Ordering"),
        ask(f"{prefix}-Q06", "Application", "A rope of 9 m is cut by 2 m. How long is it now?", "7",
            answer_unit="m", unit_rule="STATED", numeric_tolerance="0", decimal_places=0,
            response_format="Integer; unit stated in question", accepted_variants="7 m|7"),
        ask(f"{prefix}-Q07", "Remediation", "How many squares are dark?", "2", figure=GRID, unit_rule="NONE",
            media_required="Draw the grid"),
        ask(f"{prefix}-Q08", "Mastery", "Name this shape.", "square", "Text Entry", figure=SHAPE, response_format="Short text"),
        ask(f"{prefix}-Q09", "Mastery", "Name the shape with 3 sides.", "triangle", "Text Entry", response_format="Short text"),
        ask(f"{prefix}-Q10", "Reasoning", "Take 2 from 9, then from 8. Write both.", "7;6", "Text Entry"),
        ask(f"{prefix}-Q11", "Challenge", "How many in picture A are dark?", "2", figure=ROW),
        ask(f"{prefix}-Q12", "Case Study", "Double 6.", "12"),
        ask(f"{prefix}-Q13", "Case Study", "Double 8.", "16"),
    ]  # fmt: skip


def only_if_moved(prefix: str) -> list[dict[str, Any]]:
    """The same thirteen, all written as practice."""
    return [{**q, "stage": "Fluency"} for q in full(prefix)]


def only_if_alike(prefix: str) -> list[dict[str, Any]]:
    """Fourteen of five kinds, as many as the steps are: the checks have one kind."""
    kinds = [
        ("Add {0} and 1.", 3),
        ("Take 1 from {0}.", 3),
        ("Halve {0}.", 1),
        ("Double {0}.", 1),
        ("Write {0} again.", 6),
    ]
    right = [lambda n: n + 1, lambda n: n - 1, lambda n: n // 2, lambda n: n * 2, lambda n: n]
    asked = [
        (words.format(20 + 2 * n), str(answer(20 + 2 * n)))
        for (words, times), answer in zip(kinds, right, strict=True)
        for n in range(times)
    ]
    return [ask(f"{prefix}-Q{n:02}", "Fluency", stem, answer) for n, (stem, answer) in enumerate(asked, 1)]


def too_few(prefix: str) -> list[dict[str, Any]]:
    return full(prefix)[:4]


def made_up(class_level: str = "3") -> dict[str, Any]:
    """Two chapters of two skills: 13, 13, 14 and 4 questions, 44 in all."""
    c = f"MADE-C{class_level}"
    chapters = {"CH01": {"S01": full, "S02": only_if_moved}, "CH02": {"S01": only_if_alike, "S02": too_few}}
    return {
        "format": 1,
        "course": {
            "board": "CISCE", "class_level": class_level, "code": "MATHEMATICS", "subject": "MATHEMATICS",
            "display_name": "Mathematics", "edition": {"code": "2026-27", "label": "never shown"}, "status": "DRAFT",
        },
        "chapters": [
            {
                "code": chapter, "chapter_no": n, "sequence": n, "title": f"Made-Up Chapter {n}", "status": "PUBLISHED",
                "skills": [
                    {**SKILL, "code": skill, "title": f"Skill {skill} of {chapter}", "sequence": m}
                    for m, skill in enumerate(skills, 1)
                ],
            }
            for n, (chapter, skills) in enumerate(chapters.items(), 1)
        ],
        "links": [
            {
                "chapter": "CH02", "skill": "S01", "rests_on_chapter": "CH01", "rests_on_skill": "S02",
                "minimum_mastery": 70, "rescue_activity_note": None,
            }
        ],
        "questions": [
            {**q, "chapter": chapter, "skill": skill}
            for chapter, skills in chapters.items()
            for skill, questions in skills.items()
            for q in questions(f"{c}-{chapter}-{skill}")
        ],
    }  # fmt: skip


def question(course: dict[str, Any], ending: str) -> dict[str, Any]:
    """The one question whose code ends so."""
    (found,) = [q for q in course["questions"] if q["code"].endswith(ending)]
    return found


def changed(course: dict[str, Any], ending: str, **what: Any) -> dict[str, Any]:
    other = copy.deepcopy(course)
    question(other, ending).update(what)
    return other


def packed(course: Any) -> bytes:
    return gzip.compress(json.dumps(course, ensure_ascii=False).encode())
