"""What a child may be given: the one place that decides it (Q1).

It is asked at the moment of giving, never before, and it reads only what was signed
off. What the last file says about a question, its newest wording, its skill or its
step, is not looked at here: a new file changes nothing for a child until a person
has signed the chapter off again.
"""

from sqlalchemy import ColumnElement, Select, and_, exists, func, or_, select
from sqlalchemy.orm import aliased

from app.courses.steps import Step
from app.courses.tables import Chapter, QuestionVersion, SignOff, SignOffItem, Withdrawal


def is_newest() -> ColumnElement[bool]:
    """This sign-off is the last one of its chapter."""
    other = aliased(SignOff)
    newest = select(func.max(other.id)).where(other.chapter_id == SignOff.chapter_id).scalar_subquery()
    return SignOff.id == newest


def is_not_taken_back() -> ColumnElement[bool]:
    """Judged for the wording that was signed, not for the question.

    A question is taken back because of what it says. When it is brought back, it is
    for the wording a person saw then. If that is another one, the old wording stays
    out until the new one is signed off.
    """
    since_then_for_other_words = and_(
        # The same instant counts as after: when in doubt, it isn't given.
        Withdrawal.back_at >= SignOff.at,
        Withdrawal.back_version_id.is_distinct_from(SignOffItem.version_id),
    )
    return ~exists().where(
        Withdrawal.question_id == QuestionVersion.question_id,
        or_(Withdrawal.back_at.is_(None), since_then_for_other_words),
    )


def given_now() -> Select:
    """Every question any child may be given, with the skill and step it is for."""
    return (
        select(
            SignOffItem.skill_id,
            SignOffItem.step,
            SignOffItem.version_id,
            SignOffItem.kind,
            QuestionVersion.question_id,
        )
        .join(SignOff, SignOff.id == SignOffItem.sign_off_id)
        .join(QuestionVersion, QuestionVersion.id == SignOffItem.version_id)
        .join(Chapter, Chapter.id == SignOff.chapter_id)
        .where(
            is_newest(),
            is_not_taken_back(),
            SignOffItem.repeat_of_id.is_(None),
            Chapter.opened_at.is_not(None),
        )
    )


def may_be_given(*, skill: int, step: Step) -> Select:
    """The questions a child may be given in this step of this skill, right now."""
    return given_now().where(SignOffItem.skill_id == skill, SignOffItem.step == step)
