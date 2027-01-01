"""What a child's own pages ask: signing in and out, who is here, and how the
child likes to work.

Every try at a password is counted before it is looked at (app/tries.py), slow
work is done with nothing held, and only then is the sign-in's row taken and
everything asked once more.
"""

from datetime import date, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import clock, passwords, tries
from app.children import (
    DAYS_AHEAD_AT_MOST,
    Child,
    ChildChoices,
    ChildCourse,
    ChildSignIn,
    Here,
    current_child,
    end_session,
    forget_cookie,
    from_home,
    lock,
    lock_sign_in,
    says_yes_to,
    sign_in,
    today_of,
    who_is_here,
)
from app.courses.tables import Chapter, Course
from app.database import get_db
from app.errors import refuse
from app.limits import limited
from app.network import network_of

TEST_WITHIN = timedelta(days=120)

router = APIRouter(prefix="/api/child")


class Sent(BaseModel):
    model_config = ConfigDict(extra="forbid")


class NameAndPassword(Sent):
    signInName: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=1000)


class InOneSubject(Sent):
    courseId: int = Field(ge=1, le=2**31 - 1)
    chapterId: int | None = Field(ge=1, le=2**31 - 1)
    testOn: date | None


class Choices(Sent):
    language: Literal["english", "hinglish"]
    days: list[int] = Field(min_length=1, max_length=7)
    minutes: Literal[10, 15, 20]
    subjects: list[InOneSubject] = Field(max_length=20)


class Ahead(Sent):
    days: Literal[1, 7]


def about(db: Session, child: Child) -> dict[str, Any]:
    return {
        "id": child.id,
        "firstName": child.first_name,
        "board": child.board,
        "classLevel": child.class_level,
        "today": today_of(child),
        # The first questions have been answered.
        "met": db.get(ChildChoices, child.id) is not None,
        "isTest": child.is_test,
        # The parent's answer, on whichever phone this is.
        "buddy": says_yes_to(db, child.id, "buddy"),
    }


# --- signing in and out -----------------------------------------------------------


@router.post("/sign-in", dependencies=[Depends(from_home), Depends(limited("child sign-in"))])
def use_password(
    sent: NameAndPassword, request: Request, response: Response, db: Session = Depends(get_db)
) -> dict[str, Any]:
    name, network = sent.signInName.strip().lower(), network_of(request)
    wait = tries.wait_for(db, "child password", name, network)
    if wait:
        refuse("TOO_MANY_PASSWORDS", retry_after=wait)
    kept = db.scalar(select(ChildSignIn.password_hash).where(ChildSignIn.sign_in_name == name))
    # The same work and the same words, whether the name is anybody's or not (S2).
    if not passwords.matches(db, sent.password, kept, family=True):
        refuse("SIGN_IN_WRONG")
    row = lock_sign_in(db, ChildSignIn.sign_in_name == name)
    # The password may have been changed while this one was being checked (S7).
    if not row or row.password_hash != kept:
        refuse("SIGN_IN_WRONG")
    tries.clear(db, "child password", name, network)
    sign_in(db, row.child_id, request, response)
    me = about(db, db.get_one(Child, row.child_id))
    db.commit()
    return me


@router.get("/me")
def me(here: Here = Depends(who_is_here), db: Session = Depends(get_db)) -> dict[str, Any]:
    return about(db, here.child)


@router.post("/sign-out", status_code=204)
def sign_out(response: Response, here: Here = Depends(current_child), db: Session = Depends(get_db)) -> None:
    end_session(db, here.session)
    db.commit()
    forget_cookie(response)


# --- how the child likes to work --------------------------------------------------


def _in_words(subject: str) -> str:
    """The school's file has "MATHEMATICS". A short one, like "EVS", is its own name."""
    return subject.title() if subject.isupper() and len(subject) > 4 else subject


def _choices(db: Session, child: Child) -> dict[str, Any]:
    """With every subject of the child's class, and the chapters school can be on."""
    chosen = db.get(ChildChoices, child.id)
    found = db.execute(
        select(Course, Chapter)
        .join(Chapter, Chapter.course_id == Course.id)
        .where(Course.board == child.board, Course.class_level == child.class_level)
        .order_by(Course.subject, Chapter.number, Chapter.id)
    ).all()
    mine = {c.course_id: c for c in db.scalars(select(ChildCourse).where(ChildCourse.child_id == child.id))}
    subjects: dict[int, dict[str, Any]] = {}
    for course, chapter in found:
        at, today = mine.get(course.id), today_of(child)
        subject = subjects.setdefault(
            course.id,
            {
                "courseId": course.id,
                "subject": _in_words(course.subject),
                "chapterId": at.chapter_id if at else None,
                # A test that is over is no longer said to be coming.
                "testOn": at.test_on if at and at.test_on and at.test_on >= today else None,
                "chapters": [],
            },
        )
        subject["chapters"].append({"id": chapter.id, "number": chapter.number, "title": chapter.title})
    return {
        "language": chosen.language if chosen else "english",
        "days": chosen.days if chosen else [1, 2, 3, 4, 5],
        "minutes": chosen.minutes if chosen else 15,
        "subjects": list(subjects.values()),
    }


@router.get("/choices")
def choices(here: Here = Depends(current_child), db: Session = Depends(get_db)) -> dict[str, Any]:
    return _choices(db, here.child)


@router.post("/choices")
def choose(sent: Choices, here: Here = Depends(current_child), db: Session = Depends(get_db)) -> dict[str, Any]:
    """All of it at once, or none of it."""
    child = lock(db, here.child.id)
    today, days = today_of(child), sorted(set(sent.days))
    if days[0] < 0 or days[-1] > 6:
        refuse("NOT_READ")
    of_this_class = {
        (course_id, chapter_id)
        for course_id, chapter_id in db.execute(
            select(Course.id, Chapter.id)
            .join(Chapter, Chapter.course_id == Course.id)
            .where(Course.board == child.board, Course.class_level == child.class_level)
        )
    }
    courses = {course_id for course_id, _ in of_this_class}
    if len({s.courseId for s in sent.subjects}) != len(sent.subjects):
        refuse("NOT_READ")
    for subject in sent.subjects:
        # Another class's chapter and one that never was get the same answer (F3).
        if subject.courseId not in courses:
            refuse("NOT_FOUND")
        if subject.chapterId is not None and (subject.courseId, subject.chapterId) not in of_this_class:
            refuse("NOT_FOUND")
        if subject.testOn and subject.testOn > today + TEST_WITHIN:
            refuse("TEST_TOO_FAR")
    how = {"language": sent.language, "days": days, "minutes": sent.minutes, "changed_at": clock.now()}
    db.execute(
        insert(ChildChoices)
        .values(child_id=child.id, **how)
        .on_conflict_do_update(index_elements=["child_id"], set_=how)
    )
    for subject in sent.subjects:
        at = {"chapter_id": subject.chapterId, "test_on": subject.testOn}
        db.execute(
            insert(ChildCourse)
            .values(child_id=child.id, course_id=subject.courseId, **at)
            .on_conflict_do_update(index_elements=["child_id", "course_id"], set_=at)
        )
    db.commit()
    return _choices(db, child)


# --- for a made-up child only -----------------------------------------------------


def _made_up(db: Session, here: Here) -> Child:
    """A real child is told that there is no such thing, and the database would
    refuse the clock all the same."""
    child = lock(db, here.child.id)
    if child.is_test is not True:
        refuse("NOT_FOUND")
    return child


@router.post("/test/skip-ahead")
def skip_ahead(sent: Ahead, here: Here = Depends(current_child), db: Session = Depends(get_db)) -> dict[str, Any]:
    child = _made_up(db, here)
    child.days_ahead = min(DAYS_AHEAD_AT_MOST, child.days_ahead + sent.days)
    db.commit()
    return about(db, child)


@router.post("/test/start-over")
def start_over(here: Here = Depends(current_child), db: Session = Depends(get_db)) -> dict[str, Any]:
    """The child's own choices go and the clock is right again. What the parent
    agreed to, and the sign-in, stay."""
    child = _made_up(db, here)
    child.days_ahead = 0
    for table in (ChildCourse, ChildChoices):
        db.execute(delete(table).where(table.child_id == child.id))
    db.commit()
    return about(db, child)
