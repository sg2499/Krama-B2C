"""Reading, signing off, opening, closing, taking back and bringing back.

Everything here waits for the same lock as a load, so no two changes of a course meet.
What a person saw is sent back with what they decided, and if it isn't so any more,
nothing is done. Each change and its line in Change History are kept together.
"""

from collections.abc import Collection
from dataclasses import dataclass, field

from sqlalchemy import insert, select, update
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app import clock
from app.control_log import What, write
from app.courses.load import hold_courses
from app.courses.sets import Item, Signed, by_skill, loaded, set_mark, short_of, signed, skill_mark, with_enough
from app.courses.tables import (
    Chapter,
    Course,
    Question,
    QuestionVersion,
    SignOff,
    SignOffItem,
    Skill,
    SkillRead,
    Withdrawal,
)
from app.courses.wording import says_again, worth_a_look
from app.errors import refuse
from app.marking import COMMIT
from app.staff import Staff


@dataclass
class Now:
    """A chapter as it is at this moment."""

    chapter: Chapter
    course: Course
    items: list[Item]
    signed: Signed | None
    skills: list[Skill]
    reads: dict[int, SkillRead]
    contents: dict[int, dict] = field(default_factory=dict)

    @property
    def set_mark(self) -> str:
        return set_mark(self.items)

    def is_read(self, skill: int, items: Collection[Item]) -> bool:
        read = self.reads.get(skill)
        return read is not None and read.skill_mark == skill_mark(items)

    @property
    def unread(self) -> set[int]:
        """Skills with a question in them that nobody has read as it is now."""
        return {skill for skill, items in by_skill(self.items).items() if not self.is_read(skill, items)}


def look(db: Session, chapter_id: int) -> Now:
    found = db.execute(
        select(Chapter, Course)
        .join(Course, Course.id == Chapter.course_id)
        .where(Chapter.id == chapter_id)
        .execution_options(populate_existing=True)
    ).first()
    if not found:
        refuse("NOT_FOUND")
    chapter, course = found
    skills = db.scalars(select(Skill).where(Skill.chapter_id == chapter.id).order_by(Skill.number, Skill.id)).all()
    newest = (
        select(SkillRead)
        .ext(distinct_on(SkillRead.skill_id))
        .where(SkillRead.skill_id.in_([s.id for s in skills]))
        .order_by(SkillRead.skill_id, SkillRead.id.desc())
    )
    return Now(
        chapter=chapter,
        course=course,
        items=loaded(db, [chapter.id])[chapter.id],
        signed=signed(db, [chapter.id]).get(chapter.id),
        skills=list(skills),
        reads={r.skill_id: r for r in db.scalars(newest)},
    )


def words_of(db: Session, versions: Collection[int]) -> dict[int, dict]:
    return dict(
        db.execute(select(QuestionVersion.id, QuestionVersion.content).where(QuestionVersion.id.in_(versions))).all()
    )


def notes_on(items: Collection[Item], contents: dict[int, dict]) -> dict[int, list[str]]:
    """What is worth a second look, by question. A repeat is given to nobody, so
    nothing is said of it."""
    sent_out = {(i.skill, *says_again(contents[i.version])) for i in items if i.out}
    found = {}
    for i in items:
        if not i.counts:
            continue
        notes = worth_a_look(contents[i.version])
        if (i.skill, *says_again(contents[i.version])) in sent_out:
            notes.append("same as one taken back")
        if notes:
            found[i.question] = notes
    return found


def _about(now: Now) -> str:
    said = f"{now.chapter.number}. {now.chapter.title}, {now.course.name}"
    return said if len(said) <= 120 else f"{said[:117]}..."


def _so_many(n: int, one: str = "question", more: str = "questions") -> str:
    return f"{n:,} {one if n == 1 else more}"


# --- a chapter --------------------------------------------------------------------


def read_skill(db: Session, who: Staff, chapter_id: int, skill_id: int, seen: str) -> None:
    """Somebody says they have read every question of a skill. The row is its record."""
    hold_courses(db)
    now = look(db, chapter_id)
    items = by_skill(now.items).get(skill_id)
    if not items:
        refuse("NOT_FOUND")
    if skill_mark(items) != seen:
        refuse("SEEN_CHANGED")
    if not now.is_read(skill_id, items):
        db.add(
            SkillRead(
                skill_id=skill_id,
                skill_mark=seen,
                questions=sum(i.repeat_of is None for i in items),
                staff_id=who.id,
                who=who.name,
                roles=who.roles_said,
                at=clock.now(),
            )
        )
    db.commit()


def sign_off(db: Session, who: Staff, chapter_id: int, seen: str) -> None:
    hold_courses(db)
    now = look(db, chapter_id)
    going_in = [i for i in now.items if not i.out]
    if not going_in:
        refuse("SIGN_OFF_EMPTY")
    if now.set_mark != seen:
        refuse("SEEN_CHANGED")
    if now.signed and now.signed.sign_off.set_mark == seen:
        refuse("SIGN_OFF_SAME")
    if now.unread:
        refuse("SIGN_OFF_NOT_READ")
    if now.chapter.opened_at and now.signed and with_enough(now.signed.items) - with_enough(going_in):
        refuse("SIGN_OFF_SHORT")
    moved = sum(i.moved for i in going_in)
    worth = len(notes_on(now.items, words_of(db, [i.version for i in now.items])))
    this = SignOff(
        chapter_id=now.chapter.id,
        set_mark=seen,
        questions=len(going_in),
        moved=moved,
        worth_a_look=worth,
        marker_commit=COMMIT,
        staff_id=who.id,
        who=who.name,
        roles=who.roles_said,
        at=clock.now(),
    )
    db.add(this)
    db.flush()
    db.execute(
        insert(SignOffItem),
        [
            {
                "sign_off_id": this.id,
                "version_id": i.version,
                "skill_id": i.skill,
                "step": i.step,
                "kind": i.kind,
                "repeat_of_id": i.repeat_of,
            }
            for i in going_in
        ],
    )
    before = f"{_so_many(now.signed.sign_off.questions)} signed off" if now.signed else "Not signed off"
    after = f"{_so_many(len(going_in))} signed off: {moved:,} in another step, {worth:,} worth a second look"
    write(db, who, What.SIGNED_OFF, _about(now), before, after)
    db.commit()


def open_up(db: Session, who: Staff, chapter_id: int, seen: int, why: str) -> None:
    """Only with all three facts: approved, signed off, and enough in every skill."""
    hold_courses(db)
    now = look(db, chapter_id)
    if now.chapter.opened_at:
        refuse("CHAPTER_OPEN")
    if not now.signed:
        refuse("CHAPTER_NOT_SIGNED")
    if now.signed.sign_off.id != seen:
        refuse("SEEN_CHANGED")
    if short(now):
        refuse("CHAPTER_SHORT")
    now.chapter.opened_at, now.chapter.opened_by = clock.now(), who.name
    given = sum(i.counts for i in now.signed.items)
    write(db, who, What.OPENED, _about(now), "Closed", f"Open, with {_so_many(given)} for children", why)
    db.commit()


def close(db: Session, who: Staff, chapter_id: int, why: str) -> None:
    hold_courses(db)
    now = look(db, chapter_id)
    if not now.chapter.opened_at:
        refuse("CHAPTER_CLOSED")
    now.chapter.opened_at = now.chapter.opened_by = None
    write(db, who, What.CLOSED, _about(now), "Open", "Closed", why)
    db.commit()


def short(now: Now) -> set[int]:
    return short_of([s.id for s in now.skills if s.in_file], now.signed.items if now.signed else [])


# --- a question -------------------------------------------------------------------


def _question(db: Session, code: str) -> Question:
    hold_courses(db)
    found = db.scalar(select(Question).where(Question.code == code).execution_options(populate_existing=True))
    return found or refuse("NOT_FOUND")


def _open_withdrawal(db: Session, question: Question) -> Withdrawal | None:
    return db.scalar(select(Withdrawal).where(Withdrawal.question_id == question.id, Withdrawal.back_at.is_(None)))


def take_back(db: Session, who: Staff, code: str, why: str) -> None:
    question = _question(db, code)
    if _open_withdrawal(db, question):
        refuse("QUESTION_OUT")
    db.add(Withdrawal(question_id=question.id, source="Krama", why=why, at=clock.now(), taken_by=who.name))
    write(db, who, What.TAKEN_BACK, f"Question {code}", "In use", "Taken back. No child is given it", why)
    db.commit()


def bring_back(db: Session, who: Staff, code: str, version: int, why: str) -> None:
    question = _question(db, code)
    withdrawal = _open_withdrawal(db, question)
    if not withdrawal:
        refuse("QUESTION_IN")
    if question.current_version_id is None:
        refuse("QUESTION_NOT_READY")
    if question.current_version_id != version:
        refuse("SEEN_CHANGED")
    # Only these four columns: the server has no right to the others (0004).
    db.execute(
        update(Withdrawal)
        .where(Withdrawal.id == withdrawal.id)
        .values(back_at=clock.now(), back_by=who.name, back_why=why, back_version_id=version),
        execution_options={"synchronize_session": False},
    )
    chapter = db.scalar(select(Skill.chapter_id).where(Skill.id == question.skill_id))
    as_signed = signed(db, [chapter]).get(chapter)
    again = as_signed is not None and any(i.question == question.id and i.counts for i in as_signed.items)
    after = "In use again, as it was signed off" if again else "In use again. It waits for the next sign-off"
    write(db, who, What.BROUGHT_BACK, f"Question {code}", "Taken back", after, why)
    db.commit()
