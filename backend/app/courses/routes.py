"""The Courses page of Krama Control."""

from typing import Any

from fastapi import APIRouter, Depends, Path, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.courses import load as loading
from app.courses.steps import ALL_NEEDED, Step, has_enough
from app.courses.tables import Chapter, Course, Load, Placement, Question, Skill, Withdrawal
from app.database import get_db
from app.errors import refuse
from app.staff import Here, Role, staff_only

router = APIRouter(prefix="/api/control/courses")
sees = staff_only(Role.ACADEMIC_REVIEWER)
loads = staff_only(Role.OWNER)

LoadId = Path(ge=1, le=2**31 - 1)


async def body(request: Request) -> bytes:
    return await request.body()


def _load(load: Load) -> dict[str, Any]:
    return {
        "id": load.id,
        "state": load.state,
        "course": load.course,
        "file": load.file_mark[:12],
        "readBy": load.read_by,
        "readAt": load.read_at,
        "loadedBy": load.loaded_by,
        "loadedAt": load.loaded_at,
        "report": load.report,
    }


def _chapters(db: Session, course: Course) -> list[dict[str, Any]]:
    """What each chapter holds now, counted from the questions themselves: one ask
    for all of them, however many chapters there are (R2)."""
    skills: dict[int, list[tuple[Step, str, bool]]] = {}
    questions: dict[int, int] = {}
    taken_back: dict[int, int] = {}
    in_chapter: dict[int, int] = {}
    chapters = db.scalars(select(Chapter).where(Chapter.course_id == course.id).order_by(Chapter.number)).all()
    for skill, chapter in db.execute(
        select(Skill.id, Skill.chapter_id).where(Skill.chapter_id.in_([c.id for c in chapters]))
    ):
        skills[skill] = []
        in_chapter[skill] = chapter
    found = db.execute(
        select(
            Question.skill_id,
            Placement.step,
            Placement.written_for,
            Placement.kind,
            Placement.repeat_of_id,
            Withdrawal.id,
        )
        .join(Placement, Placement.question_id == Question.id)
        .outerjoin(Withdrawal, (Withdrawal.question_id == Question.id) & Withdrawal.back_at.is_(None))
        .where(Question.skill_id.in_(skills), Question.current_version_id.is_not(None))
    )
    for skill, step, written_for, kind, repeat_of, withdrawn in found:
        chapter = in_chapter[skill]
        questions[chapter] = questions.get(chapter, 0) + 1
        if withdrawn:
            taken_back[chapter] = taken_back.get(chapter, 0) + 1
        elif not repeat_of:
            skills[skill].append((Step(step), kind, step == written_for))
    return [
        {
            "code": c.code,
            "number": c.number,
            "title": c.title,
            "questions": questions.get(c.id, 0),
            "takenBack": taken_back.get(c.id, 0),
            "skills": sum(chapter == c.id for chapter in in_chapter.values()),
            "enough": _enough([skills[s] for s, chapter in in_chapter.items() if chapter == c.id], moved=True),
            "enoughAsWritten": _enough(
                [skills[s] for s, chapter in in_chapter.items() if chapter == c.id], moved=False
            ),
        }
        for c in chapters
    ]


def _enough(skills: list[list[tuple[Step, str, bool]]], *, moved: bool) -> int:
    return sum(has_enough([(step, kind) for step, kind, stays in s if moved or stays], unlike=True) for s in skills)


@router.get("", dependencies=[Depends(sees)])
def courses(db: Session = Depends(get_db)) -> dict[str, Any]:
    waiting = db.scalar(select(Load).where(Load.state != "loaded"))
    last = db.scalar(select(Load).where(Load.state == "loaded").order_by(Load.id.desc()).limit(1))
    return {
        "courses": [
            {"id": c.id, "name": c.name, "chapters": _chapters(db, c)}
            for c in db.scalars(select(Course).order_by(Course.name))
        ],
        "waiting": _load(waiting) if waiting else None,
        "last": _load(last) if last else None,
        "needed": ALL_NEEDED,
    }


@router.post("/file")
def read_a_file(
    here: Here = Depends(loads), packed: bytes = Depends(body), db: Session = Depends(get_db)
) -> dict[str, Any]:
    who = here.staff.name
    # The sign-in has been read. Reading the file takes seconds, and holds nothing.
    db.rollback()
    with loading.one_at_a_time():
        return _load(loading.take(db, who, packed))


@router.get("/file/{load_id}/lists/{name}", dependencies=[Depends(sees)])
def the_questions_behind_a_count(name: str, load_id: int = LoadId, db: Session = Depends(get_db)) -> list[list[str]]:
    lines = db.scalar(select(Load.lines).where(Load.id == load_id))
    if lines is None:
        refuse("FILE_GONE")
    if name not in lines:
        refuse("NOT_FOUND")
    return lines[name]


@router.post("/file/{load_id}/dry-run", dependencies=[Depends(loads)])
def dry_run(load_id: int = LoadId, db: Session = Depends(get_db)) -> dict[str, Any]:
    with loading.one_at_a_time():
        loading.try_out(db, load_id, loading.waiting(db, load_id))
        return _load(db.get(Load, load_id) or refuse("FILE_GONE"))


@router.post("/file/{load_id}/load")
def load_it(here: Here = Depends(loads), load_id: int = LoadId, db: Session = Depends(get_db)) -> dict[str, Any]:
    with loading.one_at_a_time():
        file = loading.waiting(db, load_id)
        loading.put_in(db, load_id, file, here.staff)
        return _load(db.get_one(Load, load_id))


@router.post("/file/{load_id}/drop", dependencies=[Depends(loads)], status_code=204)
def drop(load_id: int = LoadId, db: Session = Depends(get_db)) -> None:
    loading.drop(db, load_id)
