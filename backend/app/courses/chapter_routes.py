"""One chapter's page in Krama Control: what is in it, and what may be done with it."""

import base64
import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path
from pydantic import AfterValidator, BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.courses import sign_off as doing
from app.courses.file import Code, for_the_marker
from app.courses.given import given_now
from app.courses.sets import Item, by_skill, since, skill_mark, with_enough
from app.courses.steps import ALL_NEEDED, Step
from app.courses.tables import Question, SignOffItem, Withdrawal
from app.courses.wording import right_answer
from app.database import get_db
from app.errors import refuse
from app.limits import limited
from app.marking import answer_instruction, answer_unit_label, svg_for
from app.staff import Here, Role, staff_only

router = APIRouter(prefix="/api/control/courses")
careful = [Depends(limited("course change"))]
reviews = staff_only(Role.ACADEMIC_REVIEWER)
opens = staff_only(Role.OWNER)

Id = Annotated[int, Path(ge=1, le=2**31 - 1)]
Mark = Field(pattern=r"^[0-9a-f]{64}$")
_CHOICES = ("Single Select", "Multi Select")


def _said(why: str) -> str:
    """One line of words, as Change History keeps it."""
    return " ".join(re.sub(r"[\x00-\x1f\x7f]", " ", why).split())


class Sent(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Seen(Sent):
    seen: str = Mark


class Why(Sent):
    why: Annotated[str, Field(max_length=300), AfterValidator(_said)]

    @property
    def reason(self) -> str:
        """The same rule as the page's: eight letters or digits, in any script."""
        return self.why if sum(c.isalnum() for c in self.why) >= 8 else refuse("REASON_SHORT")


class SeenAndWhy(Why):
    seen: int = Field(ge=1, le=2**31 - 1)


# --- what is in it ----------------------------------------------------------------


@router.get("/chapters/{chapter_id}", dependencies=[Depends(reviews)])
def chapter(chapter_id: Id, db: Session = Depends(get_db)) -> dict[str, Any]:
    now = doing.look(db, chapter_id)
    items = by_skill(now.items)
    as_signed = now.signed.items if now.signed else []
    enough, enough_signed = with_enough(now.items), with_enough(as_signed)
    changes = since(now.items, as_signed) if now.signed else {}
    was_in = {i.question: i.skill for i in as_signed} | {i.question: i.skill for i in now.items}
    notes = doing.notes_on(now.items, doing.words_of(db, [i.version for i in now.items]))
    # The very rule a child's question will be asked by, not a count of our own (U2).
    given = given_now().where(SignOffItem.skill_id.in_([s.id for s in now.skills])).subquery()
    can_be_given = dict(db.execute(select(given.c.skill_id, func.count()).group_by(given.c.skill_id)).all())
    parts = {i.skill for i in as_signed if i.counts} | set(items)
    skills = []
    for s in now.skills:
        if not s.in_file and s.id not in parts:
            continue
        its = items.get(s.id, [])
        read = now.reads.get(s.id)
        skills.append(
            {
                "id": s.id,
                "number": s.number,
                "title": s.title,
                "questions": sum(i.counts for i in its),
                "repeats": sum(i.repeat_of is not None and not i.out for i in its),
                "takenBack": sum(i.out for i in its),
                "moved": sum(i.moved and not i.out for i in its),
                "worthALook": sum(i.question in notes for i in its),
                "enough": s.id in enough,
                "enoughSigned": s.id in enough_signed,
                "given": can_be_given.get(s.id, 0),
                "changes": sum(was_in[question] == s.id for question in changes),
                "isRead": now.is_read(s.id, its),
                "readBy": read.who if read else None,
                "readAt": read.at if read else None,
            }
        )
    last = now.signed.sign_off if now.signed else None
    going_in = [i for i in now.items if not i.out]
    return {
        "id": now.chapter.id,
        "course": now.course.name,
        "number": now.chapter.number,
        "title": now.chapter.title,
        "openedAt": now.chapter.opened_at,
        "openedBy": now.chapter.opened_by,
        "mark": now.set_mark,
        "questions": len(going_in),
        "moved": sum(i.moved for i in going_in),
        "worthALook": len(notes),
        "signedOff": last
        and {
            "id": last.id,
            "at": last.at,
            "who": last.who,
            "roles": last.roles,
            "questions": last.questions,
            "isThis": last.set_mark == now.set_mark,
        },
        "changes": {name: sum(c == name for c in changes.values()) for name in ("new", "changed", "moved", "gone")},
        "short": sorted(doing.short(now)),
        "skills": skills,
        "needed": ALL_NEEDED,
    }


def _words(content: dict[str, Any]) -> dict[str, Any]:
    """A question as the reviewer reads it, its answer included."""
    marked = for_the_marker(content)
    choice = content["question_type"] in _CHOICES
    right = {letter.strip().upper() for letter in content["correct_answer"].split(",")} if choice else set()
    options = [(letter, content[f"option_{letter.lower()}"]) for letter in "ABCD"] if choice else []
    drawn = svg_for(marked)
    others = [v.strip() for v in (content["accepted_variants"] or "").split("|") if v.strip()]
    return {
        "type": content["question_type"],
        "stem": content["stem"],
        # As a picture and never as part of the page, so nothing in it can act.
        "picture": drawn and f"data:image/svg+xml;base64,{base64.b64encode(drawn.encode()).decode()}",
        "options": [{"letter": letter, "words": words, "right": letter in right} for letter, words in options if words],
        "answer": right_answer(content),
        "alsoRight": [] if choice else [v for v in dict.fromkeys(others) if v != content["correct_answer"].strip()],
        "unit": answer_unit_label(marked),
        "told": None if choice else answer_instruction(marked),
        "hint": content["hint"],
        "working": content["explanation"],
    }


@router.get("/chapters/{chapter_id}/skills/{skill_id}", dependencies=[Depends(reviews)])
def the_questions_of_a_skill(chapter_id: Id, skill_id: Id, db: Session = Depends(get_db)) -> dict[str, Any]:
    now = doing.look(db, chapter_id)
    in_order = [s for s in now.skills if s.in_file or s.id == skill_id]
    this = next((s for s in in_order if s.id == skill_id), None) or refuse("NOT_FOUND")
    items = by_skill(now.items).get(skill_id, [])
    read, unread = now.reads.get(skill_id), now.unread - {skill_id}
    # The next one after this that nobody has read yet, and then from the start again.
    at = in_order.index(this)
    to_read = next((s for s in in_order[at + 1 :] + in_order[:at] if s.id in unread), None)
    as_signed = now.signed.items if now.signed else []
    was = {i.question: i for i in as_signed}
    changes = since(now.items, as_signed) if now.signed else {}
    here = {i.question for i in now.items}
    in_this = {i.question for i in items}
    # Signed for this skill and still given in it, and the last file has it no more, or
    # has it in another skill.
    old = [i for i in as_signed if i.skill == skill_id and i.counts and i.question not in in_this]
    versions = {i.version for i in items + old} | {
        was[i.question].version for i in items if changes.get(i.question) == "changed" and not was[i.question].out
    }
    contents = doing.words_of(db, versions)
    notes = doing.notes_on(items, contents)
    asked = {i.question for i in items + old} | {i.repeat_of for i in items if i.repeat_of}
    codes = dict(db.execute(select(Question.id, Question.code).where(Question.id.in_(asked))).all())
    out = {
        w.question_id: {"why": w.why, "at": w.at, "by": w.taken_by, "source": w.source}
        for w in db.scalars(select(Withdrawal).where(Withdrawal.question_id.in_(asked), Withdrawal.back_at.is_(None)))
    }

    def one(i: Item, state: str | None) -> dict[str, Any]:
        before = was.get(i.question)
        return {
            "code": codes[i.question],
            "version": i.version,
            "step": i.step,
            "writtenFor": i.written_for,
            "repeatOf": codes.get(i.repeat_of) if i.repeat_of else None,
            "state": state,
            "worthALook": notes.get(i.question, []),
            "takenBack": out.get(i.question),
            **_words(contents[i.version]),
            # What children go on being given until the new words are signed off.
            "stillGiven": _words(contents[before.version])
            if state == "changed" and before and before.counts and before.version in contents
            else None,
        }

    order = {step: n for n, step in enumerate(Step)}
    items = sorted(items, key=lambda i: (order[i.step], codes[i.question]))
    return {
        "chapter": {
            "id": now.chapter.id,
            "course": now.course.name,
            "number": now.chapter.number,
            "title": now.chapter.title,
            "isOpen": now.chapter.opened_at is not None,
            "isSigned": now.signed is not None,
        },
        "skill": {"id": this.id, "number": this.number, "title": this.title, "of": len(in_order)},
        "isRead": now.is_read(skill_id, items),
        "readBy": read.who if read else None,
        "readAt": read.at if read else None,
        "unread": len(unread),
        "next": {"id": to_read.id, "number": to_read.number, "title": to_read.title} if to_read else None,
        "mark": skill_mark(items),
        "questions": [one(i, changes.get(i.question)) for i in items],
        "gone": [one(i, changes.get(i.question, "gone")) for i in sorted(old, key=lambda i: codes[i.question])],
        "sentBack": _sent_back(db, skill_id, here),
    }


def _sent_back(db: Session, skill_id: int, here: set[int]) -> list[dict[str, Any]]:
    """Taken back, and not in the last file in a form that can be used: it can't be
    brought back from here."""
    rows = db.execute(
        select(Question.id, Question.code, Withdrawal.why, Withdrawal.at)
        .join(Withdrawal, (Withdrawal.question_id == Question.id) & Withdrawal.back_at.is_(None))
        .where(Question.skill_id == skill_id, Question.current_version_id.is_(None))
        .order_by(Question.code)
    )
    return [{"code": code, "why": why, "at": at} for id, code, why, at in rows if id not in here]


# --- what may be done with it -----------------------------------------------------


@router.post("/chapters/{chapter_id}/skills/{skill_id}/read", status_code=204, dependencies=careful)
def read(
    sent: Seen,
    chapter_id: Id,
    skill_id: Id,
    here: Here = Depends(reviews),
    db: Session = Depends(get_db),
) -> None:
    doing.read_skill(db, here.staff, chapter_id, skill_id, sent.seen)


@router.post("/chapters/{chapter_id}/sign-off", status_code=204, dependencies=careful)
def sign_off(sent: Seen, chapter_id: Id, here: Here = Depends(reviews), db: Session = Depends(get_db)) -> None:
    doing.sign_off(db, here.staff, chapter_id, sent.seen)


@router.post("/chapters/{chapter_id}/open", status_code=204, dependencies=careful)
def open_up(sent: SeenAndWhy, chapter_id: Id, here: Here = Depends(opens), db: Session = Depends(get_db)) -> None:
    doing.open_up(db, here.staff, chapter_id, sent.seen, sent.reason)


@router.post("/chapters/{chapter_id}/close", status_code=204, dependencies=careful)
def close(sent: Why, chapter_id: Id, here: Here = Depends(opens), db: Session = Depends(get_db)) -> None:
    doing.close(db, here.staff, chapter_id, sent.reason)


@router.post("/questions/{code}/take-back", status_code=204, dependencies=careful)
def take_back(code: Code, sent: Why, here: Here = Depends(reviews), db: Session = Depends(get_db)) -> None:
    doing.take_back(db, here.staff, code, sent.reason)


@router.post("/questions/{code}/bring-back", status_code=204, dependencies=careful)
def bring_back(code: Code, sent: SeenAndWhy, here: Here = Depends(reviews), db: Session = Depends(get_db)) -> None:
    doing.bring_back(db, here.staff, code, sent.seen, sent.reason)
