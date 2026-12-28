"""Reads the file the school version's script writes (export_for_home.py there).

What may be in it is listed, field by field (T11). One field too many, one missing,
or one of another type, and the whole file is refused: a file nobody has thought
about is not read halfway.
"""

import hashlib
import json
import zlib
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints, ValidationError

from app.courses.steps import STAGES, Step
from app.courses.wording import kind_of, says_again
from app.limits import LONGEST_ANSWER
from app.marking import UNIT_RULES, mark, svg_for, unit_code
from app.marking import Question as Marked

# The real Class 5 file is 11 MB, and half a megabyte once packed.
LONGEST_FILE = 40 * 1024 * 1024

BOARDS = {"CBSE": "CBSE", "CISCE": "ICSE", "ICSE": "ICSE"}


class NotOurs(ValueError):
    """Not a file from the script, or changed since."""


def _clean(words: str) -> str:
    # The database can't keep some of these, and no question needs one.
    if any(ord(c) < 32 and c not in "\n\t" for c in words):
        raise ValueError("a letter that can't be printed")
    return words


Words = Annotated[str, StringConstraints(max_length=4000), AfterValidator(_clean)]
Name = Annotated[str, StringConstraints(min_length=1, max_length=200, strip_whitespace=True), AfterValidator(_clean)]
Code = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$")]


class _Listed(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


class Edition(_Listed):
    code: Words
    label: Words | None


class CourseIn(_Listed):
    board: Name
    class_level: Annotated[str, StringConstraints(pattern=r"^\d{1,2}$")]
    code: Code
    subject: Code
    display_name: Name
    edition: Edition | None
    status: Words

    @property
    def name(self) -> str:
        return f"{BOARDS.get(self.board, self.board)} Class {self.class_level} {self.display_name}"


class Note(_Listed):
    tag_key: Words
    shown_note: Words | None
    next_step: Words | None
    status: Words


class SkillIn(_Listed):
    code: Code
    title: Name
    sequence: int
    status: Words
    estimated_minutes: int | None
    learning_outcome: Words | None
    prerequisite_note: Words | None
    priority_misconception: Words | None
    reviewed_notes: list[Note]


class ChapterIn(_Listed):
    code: Code
    title: Name
    chapter_no: int
    sequence: int
    status: Words
    skills: list[SkillIn]


class LinkIn(_Listed):
    chapter: Code
    skill: Code
    rests_on_chapter: Code
    rests_on_skill: Code
    minimum_mastery: int | None
    rescue_activity_note: Words | None


class Approval(_Listed):
    by: Words
    route: Words | None
    at: Words | None


class QuestionIn(_Listed):
    chapter: Code
    skill: Code
    code: Code
    status: Words
    sent_back_at: Words | None
    approval: Approval | None
    stage: Words | None
    question_type: Words
    stem: Words
    option_a: Words | None
    option_b: Words | None
    option_c: Words | None
    option_d: Words | None
    shuffle_options: bool
    correct_answer: Words
    accepted_variants: Words | None
    response_format: Words | None
    answer_unit: Words | None
    unit_rule: Words | None
    allow_unit_conversion: bool | None
    numeric_tolerance: Words | None
    decimal_places: int | None
    unit_mark: int | None
    marks: int
    auto_gradable: bool
    figure: Words | None
    hint: Words | None
    explanation: Words | None
    needs_a_person: bool
    is_repeat: bool
    repeat_of: Code | None
    media_required: Words | None
    upload_rule: Words | None
    # Said by the school version, and read by nobody here.
    assignment_code: Words | None
    competency: Words | None
    difficulty: int | None
    misconception_tag: Words | None
    quality_flags: Words | None
    quality_status: Words | None
    time_seconds: int | None

    @property
    def approved(self) -> bool:
        """The status says so, never the stamp of an approval: one may have been
        sent back since."""
        return self.status in ("APPROVED", "PUBLISHED") and self.sent_back_at is None


class FileIn(_Listed):
    format: Literal[1]
    course: CourseIn
    chapters: list[ChapterIn]
    links: list[LinkIn]
    questions: list[QuestionIn]


# What a version of a question is: every word a child sees, and all the marking uses.
# A change in one of these makes a new version, and nothing else does. In the words
# of the report, for a person.
KEPT = {
    "stem": "Wording",
    "question_type": "Kind of Answer",
    "option_a": "Options",
    "option_b": "Options",
    "option_c": "Options",
    "option_d": "Options",
    "shuffle_options": "Order of the Options",
    "figure": "Picture",
    "hint": "Hint",
    "explanation": "Working",
    "correct_answer": "Answer",
    "accepted_variants": "Other Right Answers",
    "marks": "Marks",
    "auto_gradable": "Marking",
    "response_format": "Marking",
    "answer_unit": "Unit",
    "unit_rule": "Unit",
    "allow_unit_conversion": "Unit",
    "unit_mark": "Unit",
    "numeric_tolerance": "Marking",
    "decimal_places": "Marking",
}


def content_mark(content: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(content, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def for_the_marker(content: dict[str, Any]) -> Marked:
    return Marked(**{name: content[name] for name in Marked.__dataclass_fields__})


@dataclass(frozen=True)
class Incoming:
    """A question of the file, looked at by itself."""

    code: str
    chapter: str
    skill: str
    approved: bool
    # Why it can't be used here, in words. None when it can.
    unusable: str | None
    content: dict[str, Any]
    mark: str
    kind: str
    # None only when it is unusable.
    written_for: Step | None
    says_again: tuple[str, str, str]
    # What Curriculum Studio says it repeats. None when it says nothing.
    studio_repeat_of: str | None
    media: str


def _unusable(q: QuestionIn, content: dict[str, Any]) -> str | None:
    """There is no teacher here, so a question has to work by itself (M6)."""
    if q.needs_a_person or not q.auto_gradable:
        return "It needs a person to mark it"
    if q.stage not in STAGES:
        return "The stage it was written for isn’t one we know"
    if q.answer_unit and unit_code(q.answer_unit) is None:
        return "The marking doesn’t know its unit"
    if (q.unit_rule or "").strip().upper() not in ("", *UNIT_RULES):
        return "The marking doesn’t know its rule for units"
    if not q.stem.strip():
        return "It has no wording"
    if len(q.correct_answer) > LONGEST_ANSWER:
        return "Its answer is longer than a child may send"
    if q.question_type in ("Single Select", "Multi Select"):
        options = {letter: (content[f"option_{letter.lower()}"] or "").strip().lower() for letter in "ABCD"}
        there = [words for words in options.values() if words]
        if len(there) < 2 or len(set(there)) < len(there):
            return "Its options are missing, or two of them are the same"
        key = [letter.strip().upper() for letter in q.correct_answer.split(",")]
        if not all(options.get(letter) for letter in key) or (q.question_type == "Single Select" and len(key) > 1):
            return "Its answer isn’t one of its options"
    as_marked = for_the_marker(content)
    got = mark(as_marked, q.correct_answer)
    if got.is_correct is None:
        return "The marking doesn’t know this kind of question"
    if not got.is_correct or got.score != q.marks:
        return "Its own answer doesn’t get full marks"
    if q.figure and svg_for(as_marked) is None:
        return "Its picture can’t be drawn"
    return None


@dataclass(frozen=True)
class File:
    mark: str
    course: CourseIn
    chapters: list[ChapterIn]
    links: list[LinkIn]
    questions: list[Incoming]


def unpack(packed: bytes) -> bytes:
    """Stops as soon as it grows too long, not after it has filled the memory."""
    reader = zlib.decompressobj(wbits=31)
    try:
        raw = reader.decompress(packed, LONGEST_FILE + 1)
    except zlib.error:
        raise NotOurs from None
    if len(raw) > LONGEST_FILE or not reader.eof or reader.unused_data:
        raise NotOurs
    return raw


def _once(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    """JSON lets a name come twice and keeps the last. We don't."""
    found = dict(pairs)
    if len(found) != len(pairs):
        raise ValueError("a name comes twice")
    return found


def _look(questions: list[QuestionIn]) -> Iterator[Incoming]:
    for q in questions:
        content = {name: getattr(q, name) for name in KEPT}
        # A question that isn't approved is counted and nothing more.
        unusable = _unusable(q, content) if q.approved else None
        yield Incoming(
            code=q.code,
            chapter=q.chapter,
            skill=q.skill,
            approved=q.approved,
            unusable=unusable,
            content=content,
            mark=content_mark(content),
            kind=kind_of(q.stem),
            written_for=STAGES.get(q.stage or ""),
            says_again=says_again(content),
            studio_repeat_of=q.repeat_of if q.is_repeat else None,
            media=(q.media_required or "").strip(),
        )


def read(packed: bytes) -> File:
    raw = unpack(packed)
    try:
        said = FileIn.model_validate(json.loads(raw, object_pairs_hook=_once))
    except (ValidationError, ValueError, RecursionError):
        # What was wrong is not said, and the file's own words never go to the log.
        raise NotOurs from None
    return File(
        mark=hashlib.sha256(raw).hexdigest(),
        course=said.course,
        chapters=said.chapters,
        links=said.links,
        questions=list(_look(said.questions)),
    )
