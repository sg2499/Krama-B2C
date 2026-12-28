"""courses: what there is to learn, every wording a question ever had, and each file loaded"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

# Written out here and not read from the app: a later change there must not
# change what this step did.
APP = "krama_home_app"
MAY = {
    # A course, a chapter, a skill or a question is never deleted by the server.
    "courses": "select, insert, update",
    "chapters": "select, insert, update",
    "skills": "select, insert, update",
    "questions": "select, insert, update",
    # A version can be added and read. Nothing else, ever.
    "question_versions": "select, insert",
    "skill_links": "select, insert, delete",
    "placements": "select, insert, delete",
    "withdrawals": "select, insert, update",
    "loads": "select, insert, update, delete",
}
STEPS = "'start', 'practise', 'apply', 'fix', 'check'"


def number() -> sa.Column:
    return sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False)


def words(name: str, length: int, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.String(length=length), nullable=nullable)


def whole(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.Integer(), nullable=nullable)


def when(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def points_at(table: str, column: str, other: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([column], [f"{other}.id"], name=op.f(f"fk_{table}_{column}"))


def upgrade() -> None:
    op.create_table(
        "courses",
        number(),
        words("board", 20),
        words("class_level", 10),
        words("subject", 40),
        words("name", 120),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_courses")),
    )
    op.create_index(
        op.f("ix_courses_board_class_level_subject"), "courses", ["board", "class_level", "subject"], unique=True
    )
    op.create_table(
        "chapters",
        number(),
        whole("course_id"),
        words("code", 40),
        whole("number"),
        words("title", 200),
        points_at("chapters", "course_id", "courses"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_chapters")),
    )
    op.create_index(op.f("ix_chapters_course_id_code"), "chapters", ["course_id", "code"], unique=True)
    op.create_table(
        "skills",
        number(),
        whole("chapter_id"),
        words("code", 40),
        whole("number"),
        words("title", 200),
        points_at("skills", "chapter_id", "chapters"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_skills")),
    )
    op.create_index(op.f("ix_skills_chapter_id_code"), "skills", ["chapter_id", "code"], unique=True)
    op.create_table(
        "skill_links",
        whole("skill_id"),
        whole("rests_on_id"),
        points_at("skill_links", "skill_id", "skills"),
        points_at("skill_links", "rests_on_id", "skills"),
        sa.PrimaryKeyConstraint("skill_id", "rests_on_id", name=op.f("pk_skill_links")),
    )
    op.create_table(
        "questions",
        number(),
        words("code", 40),
        whole("skill_id"),
        whole("current_version_id", nullable=True),
        points_at("questions", "skill_id", "skills"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_questions")),
        sa.UniqueConstraint("code", name=op.f("uq_questions_code")),
    )
    op.create_index(op.f("ix_questions_skill_id"), "questions", ["skill_id"])
    op.create_table(
        "question_versions",
        number(),
        whole("question_id"),
        whole("number"),
        sa.Column("content", postgresql.JSONB(), nullable=False),
        words("content_mark", 64),
        points_at("question_versions", "question_id", "questions"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_question_versions")),
    )
    op.create_index(
        op.f("ix_question_versions_question_id_number"), "question_versions", ["question_id", "number"], unique=True
    )
    op.create_foreign_key(
        op.f("fk_questions_current_version_id"), "questions", "question_versions", ["current_version_id"], ["id"]
    )
    op.create_table(
        "placements",
        whole("question_id"),
        words("step", 10),
        words("written_for", 10),
        words("kind", 16),
        whole("repeat_of_id", nullable=True),
        sa.CheckConstraint(f"step in ({STEPS})", name=op.f("ck_placements_step")),
        sa.CheckConstraint(f"written_for in ({STEPS})", name=op.f("ck_placements_written_for")),
        points_at("placements", "question_id", "questions"),
        points_at("placements", "repeat_of_id", "questions"),
        sa.PrimaryKeyConstraint("question_id", name=op.f("pk_placements")),
    )
    op.create_table(
        "withdrawals",
        number(),
        whole("question_id"),
        words("source", 20),
        words("why", 300),
        when("at"),
        when("back_at", nullable=True),
        sa.CheckConstraint("source in ('Krama', 'Curriculum Studio')", name=op.f("ck_withdrawals_source")),
        points_at("withdrawals", "question_id", "questions"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_withdrawals")),
    )
    op.create_index(
        "one_open_withdrawal", "withdrawals", ["question_id"], unique=True, postgresql_where=sa.text("back_at is null")
    )
    op.create_table(
        "loads",
        number(),
        words("state", 10),
        words("course", 120),
        words("file_mark", 64),
        words("changes_mark", 64),
        words("read_by", 80),
        when("read_at"),
        words("loaded_by", 80, nullable=True),
        when("loaded_at", nullable=True),
        sa.Column("report", postgresql.JSONB(), nullable=False),
        sa.Column("lines", postgresql.JSONB(), nullable=False),
        sa.Column("packed", sa.LargeBinary(), nullable=True),
        sa.CheckConstraint("state in ('read', 'tried', 'loaded')", name=op.f("ck_loads_state")),
        sa.CheckConstraint("(state = 'loaded') = (loaded_at is not null)", name=op.f("ck_loads_loaded_at")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_loads")),
    )
    op.create_index(
        "one_file_waiting", "loads", [sa.text("(true)")], unique=True, postgresql_where=sa.text("state <> 'loaded'")
    )
    for table, may in MAY.items():
        op.execute(f"grant {may} on {table} to {APP}")


def downgrade() -> None:
    op.drop_constraint(op.f("fk_questions_current_version_id"), "questions", type_="foreignkey")
    # What points at a table goes before it.
    for table in (
        "loads", "withdrawals", "placements", "question_versions", "questions", "skill_links", "skills", "chapters",
        "courses",
    ):  # fmt: skip
        op.drop_table(table)
