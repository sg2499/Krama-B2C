"""Puts a file into the database: all of it, or none of it.

One file waits at a time. It is read (nothing changes), tried (everything is done
and then undone), and loaded. A child sees nothing of it: that takes a sign-off and
an open chapter, and neither is made here (sign_off.py).
"""

import logging
import threading
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import bindparam, delete, func, insert, select, text, update
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app import clock
from app.control_log import What, write
from app.courses.file import File, NotOurs, read
from app.courses.report import Changes, work_out
from app.courses.tables import (
    Chapter,
    Course,
    Load,
    Placement,
    Question,
    QuestionVersion,
    Skill,
    SkillLink,
    Withdrawal,
)
from app.errors import refuse
from app.log_safety import LOGGER
from app.staff import Staff

logger = logging.getLogger(LOGGER)

# Any number, as long as it stays the same: whoever holds it may change a course.
_COURSES = 7_201
SENT_BACK = "Sent back for more work in Curriculum Studio."


# --- one at a time ----------------------------------------------------------------

# A file is a hundred megabytes of memory while it is read, and the server is small.
_reading = threading.Lock()


@contextmanager
def one_at_a_time() -> Iterator[None]:
    if not _reading.acquire(timeout=10):
        refuse("FILE_BUSY")
    try:
        yield
    finally:
        _reading.release()


def hold_courses(db: Session) -> None:
    """Every change to a course waits for this, and gives it back with its commit."""
    db.execute(text("select pg_advisory_xact_lock(:it)"), {"it": _COURSES})


# --- the file ---------------------------------------------------------------------


def _read(packed: bytes) -> File:
    try:
        return read(packed)
    except NotOurs:
        refuse("FILE_NOT_OURS")


def take(db: Session, who: str, packed: bytes) -> Load:
    """Reads a file, and keeps it with its report in place of any other that waits."""
    file = _read(packed)
    hold_courses(db)
    changes = work_out(db, file)
    db.execute(delete(Load).where(Load.state != "loaded"))
    load = Load(
        state="read",
        course=file.course.name,
        file_mark=file.mark,
        changes_mark=changes.mark,
        read_by=who,
        read_at=clock.now(),
        report=changes.report,
        lines=changes.lines,
        packed=packed,
    )
    db.add(load)
    db.commit()
    return load


def waiting(db: Session, load_id: int) -> File:
    """The file that waits, read again from what we kept."""
    found = db.execute(select(Load.state, Load.packed).where(Load.id == load_id)).first()
    # Reading it takes seconds, and needs no connection meanwhile.
    db.rollback()
    if not found:
        refuse("FILE_GONE")
    if found.state == "loaded":
        refuse("FILE_LOADED")
    return _read(found.packed)


def _put_in(db: Session, load_id: int, file: File, who: str) -> tuple[Load, Changes]:
    """Does everything, and leaves the commit to the caller."""
    hold_courses(db)
    load = db.scalar(select(Load).where(Load.id == load_id).with_for_update())
    if not load:
        refuse("FILE_GONE")
    if load.state == "loaded":
        refuse("FILE_LOADED")
    changes = work_out(db, file)
    if changes.stops:
        refuse("FILE_STOPPED")
    if changes.nothing:
        refuse("FILE_NOTHING_NEW")
    if changes.mark != load.changes_mark:
        refuse("FILE_OLD_REPORT")
    course = _write(db, changes, who)
    _look_again(db, changes, course)
    return load, changes


def try_out(db: Session, load_id: int, file: File) -> None:
    _put_in(db, load_id, file, "A dry run")
    db.rollback()
    # Only now is it known that it can be done.
    db.execute(update(Load).where(Load.id == load_id, Load.state == "read").values(state="tried"))
    db.commit()


def put_in(db: Session, load_id: int, file: File, who: Staff) -> None:
    if db.scalar(select(Load.state).where(Load.id == load_id)) == "read":
        refuse("FILE_NOT_TRIED")
    load, changes = _put_in(db, load_id, file, who.name)
    load.state, load.loaded_at, load.loaded_by, load.packed = "loaded", clock.now(), who.name, None
    report = changes.report
    write(
        db,
        who,
        What.QUESTIONS_LOADED,
        f"{load.course}, file {load.file_mark[:12]}",
        before=f"{report['inUseBefore']:,} questions in use",
        after=f"{report['usable']:,} questions in use: {report['new']:,} new, {len(changes.changed):,} changed, "
        f"{len(changes.take_back):,} taken back",
    )
    db.commit()


def drop(db: Session, load_id: int) -> None:
    hold_courses(db)
    if not db.execute(delete(Load).where(Load.id == load_id, Load.state != "loaded")).rowcount:
        db.rollback()
        refuse("FILE_GONE")
    db.commit()


# --- the writing ------------------------------------------------------------------


def _write(db: Session, changes: Changes, who: str) -> int:
    course, skills = _outline(db, changes)
    now = changes.now
    at = clock.now()

    ids = {code: here.id for code, here in now.questions.items()}
    if changes.new:
        made = insert(Question).returning(Question.code, Question.id)
        rows = [{"code": q.code, "skill_id": skills[f"{q.chapter} {q.skill}"]} for q in changes.new]
        ids |= dict(db.execute(made, rows).all())
    moved = [
        {"this": ids[q.code], "to": skills[f"{q.chapter} {q.skill}"]}
        for q in changes.changed
        if now.questions[q.code].skill != q.skill
    ]
    if moved:
        db.connection().execute(
            update(Question.__table__)
            .where(Question.__table__.c.id == bindparam("this"))
            .values(skill_id=bindparam("to")),
            moved,
        )

    versions = [
        {
            "question_id": ids[q.code],
            "number": now.questions[q.code].number + 1 if q.code in now.questions else 1,
            "content": q.content,
            "content_mark": q.mark,
        }
        for q in changes.new + changes.changed
        # A question that only moved to another skill says what it said.
        if q.code not in now.questions or now.questions[q.code].content != q.content
    ]
    if versions:
        db.execute(insert(QuestionVersion), versions)
    if changes.out_of_use:
        db.execute(
            update(Question).where(Question.code.in_(changes.out_of_use)).values(current_version_id=None),
            execution_options={"synchronize_session": False},
        )
    newest = (
        select(QuestionVersion.question_id, QuestionVersion.id)
        .ext(distinct_on(QuestionVersion.question_id))
        .order_by(QuestionVersion.question_id, QuestionVersion.number.desc())
        .subquery()
    )
    db.execute(
        update(Question)
        .where(Question.id == newest.c.question_id, Question.code.in_(changes.placed))
        .values(current_version_id=newest.c.id),
        execution_options={"synchronize_session": False},
    )

    if changes.take_back:
        db.execute(
            insert(Withdrawal),
            [
                {"question_id": ids[code], "source": "Curriculum Studio", "why": SENT_BACK, "at": at, "taken_by": who}
                for code in changes.take_back
            ],
        )

    in_course = [here.id for here in now.questions.values()]
    if in_course:
        db.execute(delete(Placement).where(Placement.question_id.in_(in_course)))
    if changes.placed:
        db.execute(
            insert(Placement),
            [
                {
                    "question_id": ids[code],
                    "step": p.step,
                    "written_for": p.written_for,
                    "kind": p.kind,
                    "repeat_of_id": ids[p.repeat_of] if p.repeat_of else None,
                }
                for code, p in changes.placed.items()
            ],
        )
    return course


def _outline(db: Session, changes: Changes) -> tuple[int, dict[str, int]]:
    """The course, its chapters, its skills and what rests on what. A chapter or a
    skill that isn't in the file stays: something here may point at it."""
    file, now = changes.file, changes.now
    course = db.get(Course, now.course) if now.course else None
    if not course:
        course = Course(board=file.course.board, class_level=file.course.class_level, subject=file.course.subject)
        db.add(course)
    course.name = file.course.name
    db.flush()
    chapters = {c.code: c for c in db.scalars(select(Chapter).where(Chapter.course_id == course.id))}
    for c in file.chapters:
        chapter = chapters.setdefault(c.code, Chapter(course_id=course.id, code=c.code))
        chapter.number, chapter.title = c.sequence, c.title
        db.add(chapter)
    db.flush()
    named = {c.id: c.code for c in chapters.values()}
    skills = {
        f"{named[s.chapter_id]} {s.code}": s for s in db.scalars(select(Skill).where(Skill.chapter_id.in_(named)))
    }
    for skill in skills.values():
        skill.in_file = False
    for c in file.chapters:
        for s in c.skills:
            skill = skills.setdefault(f"{c.code} {s.code}", Skill(chapter_id=chapters[c.code].id, code=s.code))
            skill.number, skill.title, skill.in_file = s.sequence, s.title, True
            db.add(skill)
    db.flush()
    ids = {name: s.id for name, s in skills.items()}
    db.execute(delete(SkillLink).where(SkillLink.skill_id.in_(ids.values())))
    links = {(f"{x.chapter} {x.skill}", f"{x.rests_on_chapter} {x.rests_on_skill}") for x in file.links}
    if links:
        db.execute(insert(SkillLink), [{"skill_id": ids[a], "rests_on_id": ids[b]} for a, b in sorted(links)])
    return course.id, ids


def _look_again(db: Session, changes: Changes, course: int) -> None:
    """Counted in the database itself, before anything is kept (T4)."""
    ours = select(Skill.id).join(Chapter, Chapter.id == Skill.chapter_id).where(Chapter.course_id == course)
    in_use = select(Question.id).where(Question.skill_id.in_(ours), Question.current_version_id.is_not(None))
    marks = dict(
        db.execute(
            select(Question.code, QuestionVersion.content_mark)
            .join(QuestionVersion, QuestionVersion.id == Question.current_version_id)
            .where(Question.skill_id.in_(ours))
        ).all()
    )
    placed = db.scalar(select(func.count()).select_from(Placement).where(Placement.question_id.in_(in_use)))
    stray = db.scalar(
        select(func.count())
        .select_from(Placement)
        .join(Question, Question.id == Placement.question_id)
        .where(Question.skill_id.in_(ours), Question.current_version_id.is_(None))
    )
    meant = {q.code: q.mark for q in changes.file.questions if q.code in changes.placed}
    if marks != meant or placed != len(meant) or stray:
        db.rollback()
        logger.error("A load was undone: %d in use where %d were meant, %d placed", len(marks), len(meant), placed)
        refuse("FILE_UNDONE")
