"""sign off: what was read, what was signed off, and which chapters are open"""

import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

APP = "krama_home_app"
STEPS = "'start', 'practise', 'apply', 'fix', 'check'"
BACK = "back_at, back_by, back_why, back_version_id"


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
    op.add_column("chapters", when("opened_at", nullable=True))
    op.add_column("chapters", words("opened_by", 80, nullable=True))
    op.create_check_constraint(op.f("ck_chapters_opened"), "chapters", "(opened_at is null) = (opened_by is null)")
    # Every skill here came from the last file. Nothing has a default after this step:
    # each load says it.
    op.add_column("skills", sa.Column("in_file", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.alter_column("skills", "in_file", server_default=None)

    op.add_column("withdrawals", words("taken_by", 80, nullable=True))
    op.add_column("withdrawals", words("back_by", 80, nullable=True))
    op.add_column("withdrawals", words("back_why", 300, nullable=True))
    op.add_column("withdrawals", whole("back_version_id", nullable=True))
    op.create_foreign_key(
        op.f("fk_withdrawals_back_version_id"), "withdrawals", "question_versions", ["back_version_id"], ["id"]
    )
    # On the live database there is no such row. After a step down and up again there
    # may be one, and who it was is no longer known.
    op.execute("update withdrawals set taken_by = 'Not Known' where source = 'Krama'")
    op.execute(
        "update withdrawals w set back_by = 'Not Known', back_why = 'Not Known', back_version_id = "
        "(select max(v.id) from question_versions v where v.question_id = w.question_id) where back_at is not null"
    )
    op.create_check_constraint(
        op.f("ck_withdrawals_taken_by"), "withdrawals", "taken_by is not null or source = 'Curriculum Studio'"
    )
    op.create_check_constraint(op.f("ck_withdrawals_brought_back"), "withdrawals", f"num_nonnulls({BACK}) in (0, 4)")
    # Why it was taken back, by whom and when can't be changed after.
    op.execute(f"revoke update on withdrawals from {APP}")
    op.execute(f"grant update ({BACK}) on withdrawals to {APP}")

    op.create_table(
        "skill_reads",
        number(),
        whole("skill_id"),
        words("skill_mark", 64),
        whole("questions"),
        words("staff_id", 36),
        words("who", 80),
        words("roles", 80),
        when("at"),
        points_at("skill_reads", "skill_id", "skills"),
        points_at("skill_reads", "staff_id", "staff"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_skill_reads")),
    )
    op.create_index(op.f("ix_skill_reads_skill_id"), "skill_reads", ["skill_id"])
    op.create_table(
        "sign_offs",
        number(),
        whole("chapter_id"),
        words("set_mark", 64),
        whole("questions"),
        whole("moved"),
        whole("worth_a_look"),
        words("marker_commit", 40),
        words("staff_id", 36),
        words("who", 80),
        words("roles", 80),
        when("at"),
        points_at("sign_offs", "chapter_id", "chapters"),
        points_at("sign_offs", "staff_id", "staff"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sign_offs")),
    )
    op.create_index(op.f("ix_sign_offs_chapter_id"), "sign_offs", ["chapter_id"])
    op.create_table(
        "sign_off_items",
        whole("sign_off_id"),
        whole("version_id"),
        whole("skill_id"),
        words("step", 10),
        words("kind", 16),
        whole("repeat_of_id", nullable=True),
        sa.CheckConstraint(f"step in ({STEPS})", name=op.f("ck_sign_off_items_step")),
        points_at("sign_off_items", "sign_off_id", "sign_offs"),
        points_at("sign_off_items", "version_id", "question_versions"),
        points_at("sign_off_items", "skill_id", "skills"),
        points_at("sign_off_items", "repeat_of_id", "questions"),
        sa.PrimaryKeyConstraint("sign_off_id", "version_id", name=op.f("pk_sign_off_items")),
    )
    op.create_index(
        op.f("ix_sign_off_items_skill_id_sign_off_id_step"), "sign_off_items", ["skill_id", "sign_off_id", "step"]
    )
    # A line is added and read. Nothing else, ever.
    for table in ("skill_reads", "sign_offs", "sign_off_items"):
        op.execute(f"grant select, insert on {table} to {APP}")


def downgrade() -> None:
    for table in ("sign_off_items", "sign_offs", "skill_reads"):
        op.drop_table(table)
    # First the table's own right: taking it back takes the columns' with it.
    op.execute(f"revoke update on withdrawals from {APP}")
    op.execute(f"grant update on withdrawals to {APP}")
    for column in ("back_version_id", "back_why", "back_by", "taken_by"):
        op.drop_column("withdrawals", column)
    op.drop_column("skills", "in_file")
    for column in ("opened_by", "opened_at"):
        op.drop_column("chapters", column)
