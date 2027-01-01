"""parents, children, their sign-ins, what was agreed to, and how a child likes to work"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

# Written out here and not read from the app: a later change there must not
# change what this step did.
APP = "krama_home_app"
MAY = {
    "parents": "select, insert",
    # Taking a row for a write needs a right to change something in it. This is the
    # one thing: no fault here can make a test child real, or give one another parent.
    "children": "select, insert, update (days_ahead)",
    "child_sign_ins": "select, insert, update (password_hash, changed_at)",
    "child_sessions": "select, insert, update (last_used_at, ended_at, ended_why), delete",
    # A line can be added and read. Nothing else, ever.
    "consents": "select, insert",
    "child_choices": "select, insert, update, delete",
    "child_courses": "select, insert, update, delete",
}


def when(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def the_child(table: str) -> tuple:
    return (
        sa.Column("child_id", sa.String(length=36), nullable=False),
        sa.ForeignKeyConstraint(["child_id"], ["children.id"], name=op.f(f"fk_{table}_child_id")),
    )


def upgrade() -> None:
    op.create_table(
        "parents",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("is_test", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_parents")),
        sa.UniqueConstraint("id", "is_test", name=op.f("uq_parents_id_is_test")),
    )
    op.create_table(
        "children",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("parent_id", sa.String(length=36), nullable=False),
        sa.Column("first_name", sa.String(length=60), nullable=False),
        sa.Column("board", sa.String(length=20), nullable=False),
        sa.Column("class_level", sa.String(length=10), nullable=False),
        when("opened_at"),
        sa.Column("is_test", sa.Boolean(), nullable=False),
        sa.Column("days_ahead", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "days_ahead = 0 or (is_test and days_ahead between 1 and 1000)", name=op.f("ck_children_days_ahead")
        ),
        sa.ForeignKeyConstraint(
            ["parent_id", "is_test"], ["parents.id", "parents.is_test"], name=op.f("fk_children_parent_id_is_test")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_children")),
    )
    op.create_index(op.f("ix_children_parent_id"), "children", ["parent_id"])
    op.create_table(
        "child_sign_ins",
        *the_child("child_sign_ins"),
        sa.Column("sign_in_name", sa.String(length=20), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        when("changed_at"),
        sa.CheckConstraint(
            r"sign_in_name ~ '^[a-z][a-z0-9]*(\.[a-z0-9]+)*$' and length(sign_in_name) between 4 and 20",
            name=op.f("ck_child_sign_ins_sign_in_name"),
        ),
        sa.PrimaryKeyConstraint("child_id", name=op.f("pk_child_sign_ins")),
        sa.UniqueConstraint("sign_in_name", name=op.f("uq_child_sign_ins_sign_in_name")),
    )
    op.create_table(
        "child_sessions",
        sa.Column("id", sa.String(length=36), nullable=False),
        *the_child("child_sessions"),
        sa.Column("token_mark", sa.String(length=64), nullable=False),
        sa.Column("device", sa.String(length=60), nullable=False),
        when("started_at"),
        when("last_used_at"),
        when("ended_at", nullable=True),
        sa.Column("ended_why", sa.String(length=20), nullable=True),
        sa.CheckConstraint("ended_why in ('signed out', 'password')", name=op.f("ck_child_sessions_ended_why")),
        sa.CheckConstraint("(ended_at is null) = (ended_why is null)", name=op.f("ck_child_sessions_ended")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_child_sessions")),
        sa.UniqueConstraint("token_mark", name=op.f("uq_child_sessions_token_mark")),
    )
    op.create_index(op.f("ix_child_sessions_child_id"), "child_sessions", ["child_id"])
    op.create_table(
        "consents",
        sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False),
        *the_child("consents"),
        sa.Column("about", sa.String(length=10), nullable=False),
        sa.Column("said_yes", sa.Boolean(), nullable=False),
        sa.Column("wording", sa.String(length=40), nullable=False),
        sa.Column("adult_by", sa.String(length=20), nullable=False),
        when("at"),
        sa.CheckConstraint("about in ('account', 'buddy')", name=op.f("ck_consents_about")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_consents")),
    )
    op.create_index(op.f("ix_consents_child_id"), "consents", ["child_id"])
    op.create_table(
        "child_choices",
        *the_child("child_choices"),
        sa.Column("language", sa.String(length=10), nullable=False),
        sa.Column("days", postgresql.ARRAY(sa.SmallInteger()), nullable=False),
        sa.Column("minutes", sa.SmallInteger(), nullable=False),
        when("changed_at"),
        sa.CheckConstraint("language in ('english', 'hinglish')", name=op.f("ck_child_choices_language")),
        sa.CheckConstraint(
            "cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]::smallint[]",
            name=op.f("ck_child_choices_days"),
        ),
        sa.CheckConstraint("minutes in (10, 15, 20)", name=op.f("ck_child_choices_minutes")),
        sa.PrimaryKeyConstraint("child_id", name=op.f("pk_child_choices")),
    )
    op.create_table(
        "child_courses",
        *the_child("child_courses"),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column("chapter_id", sa.Integer(), nullable=True),
        sa.Column("test_on", sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], name=op.f("fk_child_courses_course_id")),
        sa.ForeignKeyConstraint(["chapter_id"], ["chapters.id"], name=op.f("fk_child_courses_chapter_id")),
        sa.PrimaryKeyConstraint("child_id", "course_id", name=op.f("pk_child_courses")),
    )
    # Asked when everything is written and before any of it is kept, so a child and
    # the parent's yes go in together or not at all. It asks whether a yes was ever
    # given: taking it back later is another matter, and must not be refused here.
    op.execute(
        "create function child_has_a_yes() returns trigger language plpgsql as $$ begin "
        "if not exists (select from consents where child_id = new.id and about = 'account' and said_yes) then "
        "raise exception 'a child without a yes to the account' using errcode = 'check_violation'; "
        "end if; return null; end $$"
    )
    op.execute(
        "create constraint trigger child_has_a_yes after insert on children "
        "deferrable initially deferred for each row execute function child_has_a_yes()"
    )
    for table, may in MAY.items():
        op.execute(f"grant {may} on {table} to {APP}")


def downgrade() -> None:
    for table in ("child_courses", "child_choices", "consents", "child_sessions", "child_sign_ins", "children"):
        op.drop_table(table)
    op.execute("drop function child_has_a_yes()")
    op.drop_table("parents")
