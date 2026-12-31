"""What a file would change here, worked out before anything is changed (T4).

The same work is done three times: for the report, for the dry run and for the load.
Each time it starts from the file and from the database as it is at that moment, and
the mark of the outcome has to be the one the report had.
"""

import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.courses import wording
from app.courses.file import BOARDS, KEPT, File, Incoming
from app.courses.steps import Kinds, Step, could_have_enough, propose
from app.courses.tables import Chapter, Course, Placement, Question, QuestionVersion, Skill, SkillLink, Withdrawal

# How many of a file's faults that stop it are named. The rest are counted.
STOPS_NAMED = 10


@dataclass(frozen=True)
class Placed:
    step: Step
    written_for: Step
    kind: str
    # The code of the question it says again.
    repeat_of: str | None


@dataclass(frozen=True)
class Here:
    """A question as the database has it now."""

    id: int
    chapter: str
    skill: str
    in_use: bool
    number: int
    # Of its newest version, in use or not.
    content: dict[str, Any]
    placed: Placed | None
    taken_back: bool


@dataclass(frozen=True)
class Database:
    """This course as it is here now. Empty when it was never loaded."""

    course: int | None
    questions: dict[str, Here]
    # The codes of every other course.
    elsewhere: frozenset[str]
    # Chapters by "CH01" and skills by "CH01 S01", each with its number and title.
    outline: dict[str, tuple[int, str]]
    # The skills the last file had. One that has left stays in the outline.
    in_file: frozenset[str]
    links: frozenset[tuple[str, str]]


@dataclass
class Changes:
    file: File
    now: Database
    # Why the whole file can't be loaded, in sentences for the person.
    stops: list[str] = field(default_factory=list)
    new: list[Incoming] = field(default_factory=list)
    changed: list[Incoming] = field(default_factory=list)
    # The same words as its newest version here, in use until now or not.
    current: list[Incoming] = field(default_factory=list)
    take_back: list[str] = field(default_factory=list)
    # Here and in use, and after this load no longer so.
    out_of_use: list[str] = field(default_factory=list)
    placed: dict[str, Placed] = field(default_factory=dict)
    moved_places: int = 0
    report: dict[str, Any] = field(default_factory=dict)
    lines: dict[str, list[list[str]]] = field(default_factory=dict)
    mark: str = ""

    @property
    def nothing(self) -> bool:
        return not self.stops and not self.report["changes"]


def _read_database(db: Session, file: File) -> Database:
    course = db.scalar(
        select(Course.id).where(
            Course.board == file.course.board,
            Course.class_level == file.course.class_level,
            Course.subject == file.course.subject,
        )
    )
    found = db.execute(
        select(Question.id, Question.code, Question.current_version_id, Skill.code, Chapter.code, Chapter.course_id)
        .join(Skill, Skill.id == Question.skill_id)
        .join(Chapter, Chapter.id == Skill.chapter_id)
    ).all()
    ids = (
        select(Question.id)
        .join(Skill, Skill.id == Question.skill_id)
        .join(Chapter, Chapter.id == Skill.chapter_id)
        .where(Chapter.course_id == course)
    )
    newest = (
        select(QuestionVersion.question_id, QuestionVersion.number, QuestionVersion.content)
        .ext(distinct_on(QuestionVersion.question_id))
        .where(QuestionVersion.question_id.in_(ids))
        .order_by(QuestionVersion.question_id, QuestionVersion.number.desc())
    )
    versions = {id: (number, content) for id, number, content in db.execute(newest)}
    codes = {row[0]: row[1] for row in found}
    placed = {
        p.question_id: Placed(Step(p.step), Step(p.written_for), p.kind, codes.get(p.repeat_of_id))
        for p in db.scalars(select(Placement).where(Placement.question_id.in_(ids)))
    }
    taken_back = set(db.scalars(select(Withdrawal.question_id).where(Withdrawal.back_at.is_(None))))
    chapters = {c.id: c for c in db.scalars(select(Chapter).where(Chapter.course_id == course))}
    skills = {s.id: s for s in db.scalars(select(Skill).where(Skill.chapter_id.in_(chapters)))}
    named = {id: f"{chapters[s.chapter_id].code} {s.code}" for id, s in skills.items()}
    links = db.scalars(select(SkillLink).where(SkillLink.skill_id.in_(skills)))
    return Database(
        course=course,
        questions={
            code: Here(id, chapter, skill, current is not None, *versions[id], placed.get(id), id in taken_back)
            for id, code, current, skill, chapter, its_course in found
            if its_course == course
        },
        elsewhere=frozenset(code for _, code, _, _, _, its_course in found if its_course != course),
        outline={c.code: (c.number, c.title) for c in chapters.values()}
        | {named[id]: (s.number, s.title) for id, s in skills.items()},
        in_file=frozenset(named[id] for id, s in skills.items() if s.in_file),
        links=frozenset((named[link.skill_id], named[link.rests_on_id]) for link in links),
    )


def _stops(file: File, now: Database) -> list[str]:
    ours = now.questions
    found: list[str] = []
    if file.course.board not in BOARDS:
        found.append(f"The board “{file.course.board}” isn’t one we know.")
    if not file.questions:
        found.append("It holds no question at all.")
    for name, times in Counter(c.code for c in file.chapters).items():
        if times > 1:
            found.append(f"Chapter {name} is in it {times} times.")
    skills = Counter((c.code, s.code) for c in file.chapters for s in c.skills)
    for (chapter, skill), times in skills.items():
        if times > 1:
            found.append(f"Skill {skill} is in {chapter} {times} times.")
    for link in file.links:
        ends = ((link.chapter, link.skill), (link.rests_on_chapter, link.rests_on_skill))
        if any(end not in skills for end in ends) or ends[0] == ends[1]:
            found.append(f"The link from {link.skill} to {link.rests_on_skill} leads nowhere.")
    for code, times in Counter(q.code for q in file.questions).items():
        if times > 1:
            found.append(f"Question {code} is in it {times} times.")
    for q in file.questions:
        if (q.chapter, q.skill) not in skills:
            found.append(f"Question {q.code} is in a skill that isn’t in the file.")
        if q.code in now.elsewhere:
            found.append(f"Question {q.code} belongs to another course here.")
        elif q.code in ours and ours[q.code].chapter != q.chapter:
            found.append(
                f"Question {q.code} belongs to {ours[q.code].chapter} here, and the file has it in {q.chapter}."
            )
    if len(found) > STOPS_NAMED:
        found = [*found[:STOPS_NAMED], f"And {len(found) - STOPS_NAMED} more like these."]
    return found


def _what_changed(before: dict[str, Any], after: dict[str, Any]) -> str:
    return ", ".join(dict.fromkeys(said for name, said in KEPT.items() if before.get(name) != after[name]))


def _first_words(q: Incoming) -> str:
    stem = " ".join(q.content["stem"].split())
    return stem if len(stem) <= 160 else f"{stem[:157].rstrip()}..."


def _repeats(usable: list[Incoming]) -> dict[str, str]:
    """Each question that says again what another one here says, and which that is."""
    first: dict[tuple[str, ...], str] = {}
    found: dict[str, str] = {}
    for q in sorted(usable, key=lambda q: q.code):
        kept = first.setdefault((q.chapter, q.skill, *q.says_again), q.code)
        if kept != q.code:
            found[q.code] = kept
    # A person may have marked one in Curriculum Studio that no script would find. It
    # counts only while the question it repeats is here and is no repeat itself, so
    # there is always one of them left to give.
    codes = {q.code for q in usable}
    for q in sorted(usable, key=lambda q: q.code):
        kept = found.get(q.studio_repeat_of or "", q.studio_repeat_of)
        if q.code not in found and kept in codes and kept != q.code and q.code not in found.values():
            found[q.code] = kept
    return found


def _place(usable: list[Incoming], taken_back: set[str]) -> tuple[dict[str, Placed], dict[str, Kinds]]:
    """The step, the kind and the repeats of every question that can be used. One that
    was taken back fills no step, and still has its twins: they say what it said."""
    repeats = _repeats(usable)
    kinds: dict[str, dict[str, Counter[Step]]] = defaultdict(lambda: defaultdict(Counter))
    for q in usable:
        if q.code not in repeats and q.code not in taken_back:
            kinds[f"{q.chapter} {q.skill}"][q.kind][q.written_for] += 1
    steps = {skill: propose(of) for skill, of in kinds.items()}
    placed = {
        q.code: Placed(
            steps.get(f"{q.chapter} {q.skill}", {}).get(q.kind, q.written_for),
            q.written_for,
            q.kind,
            repeats.get(q.code),
        )
        for q in usable
    }
    return placed, kinds


def work_out(db: Session, file: File) -> Changes:
    now = _read_database(db, file)
    ours = now.questions
    all_ = Changes(file=file, now=now, stops=_stops(file, now))
    lines: dict[str, list[list[str]]] = defaultdict(list)
    usable: list[Incoming] = []
    not_approved = 0

    for q in file.questions:
        here = ours.get(q.code)
        in_use = here is not None and here.in_use
        if not q.approved:
            if here and not here.taken_back:
                all_.take_back.append(q.code)
                lines["taken back"].append([q.code, _first_words(q)])
            elif not here:
                not_approved += 1
            if in_use:
                all_.out_of_use.append(q.code)
            continue
        if q.unusable:
            lines["left out"].append([q.code, q.unusable + (". Its older words stay" if here else "")])
            if in_use:
                all_.out_of_use.append(q.code)
            continue
        usable.append(q)
        if here is None:
            all_.new.append(q)
        elif here.content != q.content or here.skill != q.skill:
            all_.changed.append(q)
            said = _what_changed(here.content, q.content)
            if here.skill != q.skill:
                said = ", ".join(filter(None, [said, f"Skill, from {here.skill} to {q.skill}"]))
            lines["changed"].append([q.code, said])
        else:
            all_.current.append(q)
            if not here.in_use:
                lines["in use again"].append([q.code, _first_words(q)])
        if here and here.taken_back:
            lines["still taken back"].append([q.code, _first_words(q)])

    listed = {q.code for q in file.questions}
    for code, here in ours.items():
        if code not in listed and here.in_use:
            all_.out_of_use.append(code)
            lines["gone"].append([code, "Not in this file any more"])

    placed, kinds = _place(usable, {code for code, here in ours.items() if here.taken_back})
    sent_back = {
        (q.chapter, q.skill, *q.says_again): q.code
        for q in file.questions
        if not q.approved or (q.code in ours and ours[q.code].taken_back)
    }
    all_.placed = placed
    by_code = {q.code: q for q in usable}
    for code, p in placed.items():
        q = by_code[code]
        words = _first_words(q)
        here = ours.get(code)
        if here and here.placed and here.placed != p:
            all_.moved_places += 1
        twin = sent_back.get((q.chapter, q.skill, *q.says_again))
        if twin and twin != code:
            lines["same as one sent back"].append([code, f"Asks the same as {twin}"])
        if p.repeat_of:
            lines["repeat"].append([code, f"Asks the same as {p.repeat_of}"])
        for name in wording.worth_a_look(q.content):
            hint = f" Hint: {q.content['hint']}" if name == "answer in hint" else ""
            lines[name].append([code, words + hint])
        if q.media and not q.media.lower().startswith("none") and not q.content["figure"]:
            lines["no picture"].append([code, words])

    outline = {c.code: (c.sequence, c.title) for c in file.chapters} | {
        f"{c.code} {s.code}": (s.sequence, s.title) for c in file.chapters for s in c.skills
    }
    links = {(f"{link.chapter} {link.skill}", f"{link.rests_on_chapter} {link.rests_on_skill}") for link in file.links}
    if now.course is not None:
        for name, (number, title) in outline.items():
            was = now.outline.get(name)
            if was is None:
                lines["names"].append([name, f"New: {title}"])
            elif was != (number, title):
                lines["names"].append([name, f"{was[0]}. {was[1]} becomes {number}. {title}"])
        lines["names"] += [
            [name, f"{title} is not in this file. It stays here"]
            for name, (_, title) in now.outline.items()
            if name not in outline
        ]
        if links != now.links:
            lines["names"].append(["Links", f"{len(links ^ now.links)} links between skills are added or taken out"])

    def skills_with(move: bool, unlike: bool) -> int:
        return sum(could_have_enough(of, move=move, unlike=unlike) for of in kinds.values())

    all_.report = {
        "course": file.course.name,
        "first": now.course is None,
        "stops": all_.stops,
        "inFile": len(file.questions),
        "usable": len(usable),
        "inUseBefore": sum(here.in_use for here in ours.values()),
        "new": len(all_.new),
        "changed": len(all_.changed),
        "takenBack": len(all_.take_back),
        "outOfUse": len(all_.out_of_use),
        "same": len(all_.current),
        "notApproved": not_approved,
        "placesMoved": all_.moved_places,
        "lists": {name: len(found) for name, found in sorted(lines.items()) if found},
        # Whether loading it would do anything at all.
        "changes": bool(
            now.course is None
            or all_.new
            or all_.changed
            or all_.take_back
            or all_.out_of_use
            or all_.moved_places
            or lines["in use again"]
            or links != now.links
            or any(now.outline.get(name) != said for name, said in outline.items())
            or now.in_file != {f"{c.code} {s.code}" for c in file.chapters for s in c.skills}
        ),
        "skills": sum(len(c.skills) for c in file.chapters),
        "enough": {
            "asWritten": skills_with(False, True),
            "asWrittenAndAlike": skills_with(False, False),
            "moved": skills_with(True, True),
            "movedAndAlike": skills_with(True, False),
        },
        "chapters": [
            {
                "code": c.code,
                "number": c.sequence,
                "title": c.title,
                "questions": sum(q.chapter == c.code for q in usable),
                "skills": len(c.skills),
            }
            for c in sorted(file.chapters, key=lambda c: c.sequence)
        ],
    }
    all_.lines = {name: found for name, found in lines.items() if found}
    outcome = [
        all_.file.mark,
        all_.report,
        all_.lines,
        sorted((code, p.step, p.kind, p.repeat_of) for code, p in placed.items()),
        sorted((q.code, q.mark) for q in all_.new + all_.changed),
    ]
    all_.mark = hashlib.sha256(json.dumps(outcome, sort_keys=True).encode()).hexdigest()
    return all_
