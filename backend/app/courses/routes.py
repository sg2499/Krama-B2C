"""The Courses page of Krama Control."""

from typing import Any

from fastapi import APIRouter, Depends, Path, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.courses import load as loading
from app.courses.sets import loaded, short_of, signed, since, with_enough
from app.courses.steps import ALL_NEEDED
from app.courses.tables import Chapter, Course, Load, Skill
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
    """What each chapter holds now and what of it is signed off: the same few asks for
    all of them, however many chapters there are (R2)."""
    chapters = db.scalars(select(Chapter).where(Chapter.course_id == course.id).order_by(Chapter.number)).all()
    ids = [c.id for c in chapters]
    here, done = loaded(db, ids), signed(db, ids)
    skills: dict[int, set[int]] = {}
    for skill, chapter, in_file in db.execute(
        select(Skill.id, Skill.chapter_id, Skill.in_file).where(Skill.chapter_id.in_(ids))
    ):
        if in_file:
            skills.setdefault(chapter, set()).add(skill)
    found = []
    for c in chapters:
        items, its = here[c.id], skills.get(c.id, set())
        last = done.get(c.id)
        found.append(
            {
                "id": c.id,
                "code": c.code,
                "number": c.number,
                "title": c.title,
                "questions": len(items),
                "takenBack": sum(i.out for i in items),
                "skills": len(its),
                "enough": len(with_enough(items) & its),
                "enoughAsWritten": len(with_enough(items, moved=False) & its),
                "isOpen": c.opened_at is not None,
                "signedOffAt": last.sign_off.at if last else None,
                # Not with children yet, in an open chapter or in one that will be.
                "changes": len(since(items, last.items)) if last else 0,
                "short": len(short_of(its, last.items)) if last else 0,
            }
        )
    return found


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
