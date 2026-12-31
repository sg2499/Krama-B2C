"""The questions of a chapter as sets: the one loaded now, the one signed off, and
what is different between them."""

import hashlib
import json
from collections import defaultdict
from collections.abc import Collection, Iterable
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.courses.given import is_newest, is_not_taken_back
from app.courses.steps import Step, has_enough
from app.courses.tables import Placement, Question, QuestionVersion, SignOff, SignOffItem, Skill, Withdrawal


@dataclass(frozen=True)
class Item:
    """A question in its place."""

    question: int
    version: int
    skill: int
    step: Step
    kind: str
    repeat_of: int | None
    # Taken back: loaded or signed, and given to nobody.
    out: bool
    # Not known of a signed one: it was said when it was signed.
    written_for: Step | None = None

    @property
    def moved(self) -> bool:
        return self.repeat_of is None and self.written_for not in (None, self.step)

    @property
    def counts(self) -> bool:
        return not self.out and self.repeat_of is None


@dataclass(frozen=True)
class Signed:
    sign_off: SignOff
    items: list[Item] = field(default_factory=list)


def loaded(db: Session, chapters: Collection[int]) -> dict[int, list[Item]]:
    """What the last file has here, chapter by chapter, taken back or not."""
    found: dict[int, list[Item]] = defaultdict(list)
    rows = db.execute(
        select(
            Skill.chapter_id,
            Question.id,
            Question.current_version_id,
            Question.skill_id,
            Placement.step,
            Placement.kind,
            Placement.repeat_of_id,
            Withdrawal.id,
            Placement.written_for,
        )
        .join(Question, Question.skill_id == Skill.id)
        .join(Placement, Placement.question_id == Question.id)
        .outerjoin(Withdrawal, (Withdrawal.question_id == Question.id) & Withdrawal.back_at.is_(None))
        .where(Skill.chapter_id.in_(chapters), Question.current_version_id.is_not(None))
    )
    for chapter, question, version, skill, step, kind, repeat_of, withdrawal, written_for in rows:
        out = withdrawal is not None
        found[chapter].append(Item(question, version, skill, Step(step), kind, repeat_of, out, Step(written_for)))
    return found


def signed(db: Session, chapters: Collection[int]) -> dict[int, Signed]:
    """The newest sign-off of each chapter that has one, with its questions."""
    found = {
        s.chapter_id: Signed(s)
        for s in db.scalars(select(SignOff).where(SignOff.chapter_id.in_(chapters), is_newest()))
    }
    rows = db.execute(
        select(
            SignOff.chapter_id,
            QuestionVersion.question_id,
            SignOffItem.version_id,
            SignOffItem.skill_id,
            SignOffItem.step,
            SignOffItem.kind,
            SignOffItem.repeat_of_id,
            is_not_taken_back(),
        )
        .select_from(SignOffItem)
        .join(SignOff, SignOff.id == SignOffItem.sign_off_id)
        .join(QuestionVersion, QuestionVersion.id == SignOffItem.version_id)
        .where(SignOff.chapter_id.in_(chapters), is_newest())
    )
    for chapter, question, version, skill, step, kind, repeat_of, good in rows:
        found[chapter].items.append(Item(question, version, skill, Step(step), kind, repeat_of, not good))
    return found


def _mark(facts: object) -> str:
    return hashlib.sha256(json.dumps(facts).encode()).hexdigest()


def skill_mark(items: Iterable[Item]) -> str:
    """Of everything a person reads in a skill. One that is taken back is on the page
    too, so taking it back, or bringing it back, doesn't undo the reading."""
    return _mark(sorted([i.question, i.version, i.step, i.kind, i.repeat_of or 0] for i in items))


def set_mark(items: Iterable[Item]) -> str:
    """Of what would be signed off, or was."""
    return _mark(sorted([i.question, i.version, i.skill, i.step, i.kind, i.repeat_of or 0] for i in items if not i.out))


def by_skill(items: Iterable[Item]) -> dict[int, list[Item]]:
    found: dict[int, list[Item]] = defaultdict(list)
    for i in items:
        found[i.skill].append(i)
    return found


def with_enough(items: Iterable[Item], *, moved: bool = True) -> set[int]:
    """The skills a child can go the whole way in. By the stricter rule: no two checks
    may be alike, until the academic reviewer says they may."""
    return {
        skill
        for skill, its in by_skill(i for i in items if i.counts and (moved or not i.moved)).items()
        if has_enough([(i.step, i.kind) for i in its], unlike=True)
    }


def short_of(in_file: Collection[int], signed_off: Collection[Item]) -> set[int]:
    """The skills a child couldn't go the whole way in, by what is signed off. A skill
    that has left the file and has nothing signed is no longer part of its chapter."""
    return (set(in_file) | {i.skill for i in signed_off if i.counts}) - with_enough(signed_off)


def since(now: Iterable[Item], signed_off: Iterable[Item]) -> dict[int, str]:
    """What the last file changed since the sign-off, question by question. One that
    was taken back isn't among them: that worked at once and waits for nobody."""
    was = {i.question: i for i in signed_off}
    here = {i.question: i for i in now}
    found: dict[int, str] = {}
    for question, i in here.items():
        old = was.get(question)
        if i.out:
            continue
        if old is None:
            found[question] = "new"
        elif old.version != i.version:
            found[question] = "changed"
        elif (old.skill, old.step, old.repeat_of) != (i.skill, i.step, i.repeat_of):
            found[question] = "moved"
    found |= {question: "gone" for question, old in was.items() if question not in here and not old.out}
    return found
