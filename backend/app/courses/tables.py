"""The tables of a course.

A question's words are kept as versions, and a version never changes: the server's
own user of the database may add one and read one, and that is all. A child's
answer will always point at the words that child saw.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Identity, Index, LargeBinary, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.courses.steps import Step
from app.database import Base


def _id() -> Mapped[int]:
    return mapped_column(Identity(always=True), primary_key=True)


def _one_of(column: str, values) -> str:
    return f"{column} in ({', '.join(f"'{v}'" for v in values)})"


class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (Index(None, "board", "class_level", "subject", unique=True),)

    id: Mapped[int] = _id()
    board: Mapped[str] = mapped_column(String(20))
    class_level: Mapped[str] = mapped_column(String(10))
    subject: Mapped[str] = mapped_column(String(40))
    # As people read it: "CBSE Class 5 Mathematics".
    name: Mapped[str] = mapped_column(String(120))


class Chapter(Base):
    __tablename__ = "chapters"
    __table_args__ = (
        Index(None, "course_id", "code", unique=True),
        CheckConstraint("(opened_at is null) = (opened_by is null)", name="opened"),
    )

    id: Mapped[int] = _id()
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id"))
    code: Mapped[str] = mapped_column(String(40))
    number: Mapped[int]
    title: Mapped[str] = mapped_column(String(200))
    # An open chapter is in every child's course. None: it is closed.
    opened_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    opened_by: Mapped[str | None] = mapped_column(String(80))


class Skill(Base):
    __tablename__ = "skills"
    __table_args__ = (Index(None, "chapter_id", "code", unique=True),)

    id: Mapped[int] = _id()
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id"))
    code: Mapped[str] = mapped_column(String(40))
    number: Mapped[int]
    title: Mapped[str] = mapped_column(String(200))
    # Whether the last file loaded still has it. One that has left is never deleted,
    # and it doesn't keep its chapter shut for want of questions.
    in_file: Mapped[bool] = mapped_column(default=True)


class SkillLink(Base):
    """This skill rests on that one."""

    __tablename__ = "skill_links"

    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id"), primary_key=True)
    rests_on_id: Mapped[int] = mapped_column(ForeignKey("skills.id"), primary_key=True)


class Question(Base):
    """A question's name. What it says is in its versions."""

    __tablename__ = "questions"

    id: Mapped[int] = _id()
    code: Mapped[str] = mapped_column(String(40), unique=True)
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id"), index=True)
    # The version of the last file loaded. None when that file no longer has it, or
    # has it in a form that can't be used. Its older versions stay either way.
    current_version_id: Mapped[int | None] = mapped_column(ForeignKey("question_versions.id", use_alter=True))


class QuestionVersion(Base):
    __tablename__ = "question_versions"
    __table_args__ = (Index(None, "question_id", "number", unique=True),)

    id: Mapped[int] = _id()
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"))
    number: Mapped[int]
    # Every word a child sees and every fact the marking uses (file.py, KEPT).
    content: Mapped[dict[str, Any]] = mapped_column(JSONB)
    content_mark: Mapped[str] = mapped_column(String(64))


class Placement(Base):
    """Which step a question may be used in, and its kind: the same question with
    new numbers is the same kind. A script proposes all of it (steps.py)."""

    __tablename__ = "placements"
    __table_args__ = (
        CheckConstraint(_one_of("step", Step), name="step"),
        CheckConstraint(_one_of("written_for", Step), name="written_for"),
    )

    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"), primary_key=True)
    step: Mapped[str] = mapped_column(String(10))
    # The step its label in Curriculum Studio means. Another one means it was moved.
    written_for: Mapped[str] = mapped_column(String(10))
    kind: Mapped[str] = mapped_column(String(16))
    # The question it says again. A repeat is never given to a child.
    repeat_of_id: Mapped[int | None] = mapped_column(ForeignKey("questions.id"))


class Withdrawal(Base):
    """A question that was taken back. No load brings it back: a person does, for the
    wording that person saw. The server may fill in the four back_ columns, and can
    change nothing else of it."""

    __tablename__ = "withdrawals"
    __table_args__ = (
        CheckConstraint("source in ('Krama', 'Curriculum Studio')", name="source"),
        # Those from before this column was there were made by a load.
        CheckConstraint("taken_by is not null or source = 'Curriculum Studio'", name="taken_by"),
        CheckConstraint("num_nonnulls(back_at, back_by, back_why, back_version_id) in (0, 4)", name="brought_back"),
        Index("one_open_withdrawal", "question_id", unique=True, postgresql_where=text("back_at is null")),
    )

    id: Mapped[int] = _id()
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"))
    source: Mapped[str] = mapped_column(String(20))
    why: Mapped[str] = mapped_column(String(300))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    taken_by: Mapped[str | None] = mapped_column(String(80))
    back_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    back_by: Mapped[str | None] = mapped_column(String(80))
    back_why: Mapped[str | None] = mapped_column(String(300))
    back_version_id: Mapped[int | None] = mapped_column(ForeignKey("question_versions.id"))


class SkillRead(Base):
    """Somebody has read every question of a skill, as they were then. Only added.
    `skill_mark` is the mark of what was read (sets.py): another question, another
    wording or another step makes another mark, and the skill has to be read again."""

    __tablename__ = "skill_reads"

    id: Mapped[int] = _id()
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id"), index=True)
    skill_mark: Mapped[str] = mapped_column(String(64))
    questions: Mapped[int]
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id"))
    # As they were on that day, like a line of Change History.
    who: Mapped[str] = mapped_column(String(80))
    roles: Mapped[str] = mapped_column(String(80))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SignOff(Base):
    """A chapter's questions, signed off as they were at that moment. Only added: the
    newest one of a chapter is the one that counts (given.py)."""

    __tablename__ = "sign_offs"

    id: Mapped[int] = _id()
    chapter_id: Mapped[int] = mapped_column(ForeignKey("chapters.id"), index=True)
    set_mark: Mapped[str] = mapped_column(String(64))
    questions: Mapped[int]
    # What the person was told before signing: how many had left the step they were
    # written for, and how many were worth a look.
    moved: Mapped[int]
    worth_a_look: Mapped[int]
    # The marking they were signed off with (marking/SOURCE.json).
    marker_commit: Mapped[str] = mapped_column(String(40))
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id"))
    who: Mapped[str] = mapped_column(String(80))
    roles: Mapped[str] = mapped_column(String(80))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SignOffItem(Base):
    """One question of a sign-off: the wording, and everything about its place. What a
    later file says about any of it changes nothing here."""

    __tablename__ = "sign_off_items"
    __table_args__ = (
        CheckConstraint(_one_of("step", Step), name="step"),
        Index(None, "skill_id", "sign_off_id", "step"),
    )

    sign_off_id: Mapped[int] = mapped_column(ForeignKey("sign_offs.id"), primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("question_versions.id"), primary_key=True)
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id"))
    step: Mapped[str] = mapped_column(String(10))
    kind: Mapped[str] = mapped_column(String(16))
    repeat_of_id: Mapped[int | None] = mapped_column(ForeignKey("questions.id"))


class Load(Base):
    """A file that was read. One waits at a time; the loaded ones are kept."""

    __tablename__ = "loads"
    __table_args__ = (
        CheckConstraint("state in ('read', 'tried', 'loaded')", name="state"),
        CheckConstraint("(state = 'loaded') = (loaded_at is not null)", name="loaded_at"),
        Index("one_file_waiting", text("(true)"), unique=True, postgresql_where=text("state <> 'loaded'")),
    )

    id: Mapped[int] = _id()
    state: Mapped[str] = mapped_column(String(10))
    course: Mapped[str] = mapped_column(String(120))
    # The file's fingerprint, and the mark of everything it would change here.
    file_mark: Mapped[str] = mapped_column(String(64))
    changes_mark: Mapped[str] = mapped_column(String(64))
    read_by: Mapped[str] = mapped_column(String(80))
    read_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    loaded_by: Mapped[str | None] = mapped_column(String(80))
    loaded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    report: Mapped[dict[str, Any]] = mapped_column(JSONB)
    # The questions behind each count of the report. Asked for one list at a time.
    lines: Mapped[dict[str, Any]] = mapped_column(JSONB, deferred=True)
    # The file itself, packed. It goes once it is loaded.
    packed: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
