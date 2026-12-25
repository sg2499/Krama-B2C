"""the people at Krama, and what the server's own user of the database may do"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

# Written out here and not read from the app: a later change there must not
# change what this step did.
APP = "krama_home_app"
MAY = {
    "faults": "select, insert, update, delete",
    "purpose": "select",
    "staff": "select, insert, update",
    "staff_sessions": "select, insert, update, delete",
    "staff_codes": "select, insert, update, delete",
    "sign_in_failures": "select, insert, update, delete",
    # A line can be added and read. Nothing else, ever.
    "control_log": "select, insert",
}
ROLES = "'owner', 'message reader', 'academic reviewer'"


def when(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade() -> None:
    op.create_table(
        "staff",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("sign_in_name", sa.String(length=40), nullable=False),
        sa.Column("roles", postgresql.ARRAY(sa.String(length=20)), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=True),
        sa.Column("two_step_secret", sa.Text(), nullable=True),
        sa.Column("last_step", sa.BigInteger(), nullable=True),
        when("added_at"),
        when("last_signed_in_at", nullable=True),
        when("switched_off_at", nullable=True),
        sa.CheckConstraint(
            f"cardinality(roles) > 0 and roles <@ array[{ROLES}]::varchar[]", name=op.f("ck_staff_roles")
        ),
        sa.CheckConstraint("sign_in_name = lower(sign_in_name)", name=op.f("ck_staff_sign_in_name")),
        sa.CheckConstraint("(password_hash is null) = (two_step_secret is null)", name=op.f("ck_staff_both_steps")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_staff")),
        sa.UniqueConstraint("sign_in_name", name=op.f("uq_staff_sign_in_name")),
    )
    op.create_table(
        "staff_sessions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("staff_id", sa.String(length=36), nullable=False),
        sa.Column("token_mark", sa.String(length=64), nullable=False),
        sa.Column("device", sa.String(length=60), nullable=False),
        when("started_at"),
        when("last_used_at"),
        when("ended_at", nullable=True),
        sa.ForeignKeyConstraint(["staff_id"], ["staff.id"], name=op.f("fk_staff_sessions_staff_id")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_staff_sessions")),
        sa.UniqueConstraint("token_mark", name=op.f("uq_staff_sessions_token_mark")),
    )
    op.create_index(op.f("ix_staff_sessions_staff_id"), "staff_sessions", ["staff_id"])
    op.create_table(
        "staff_codes",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("staff_id", sa.String(length=36), nullable=False),
        sa.Column("kind", sa.String(length=10), nullable=False),
        sa.Column("code_mark", sa.String(length=64), nullable=False),
        when("ends_at", nullable=True),
        when("used_at", nullable=True),
        sa.CheckConstraint("kind in ('start', 'back-up')", name=op.f("ck_staff_codes_kind")),
        sa.ForeignKeyConstraint(["staff_id"], ["staff.id"], name=op.f("fk_staff_codes_staff_id")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_staff_codes")),
        sa.UniqueConstraint("code_mark", name=op.f("uq_staff_codes_code_mark")),
    )
    op.create_index(op.f("ix_staff_codes_staff_id"), "staff_codes", ["staff_id"])
    op.create_table(
        "sign_in_failures",
        sa.Column("kind", sa.String(length=30), nullable=False),
        sa.Column("who", sa.String(length=64), nullable=False),
        sa.Column("network", sa.String(length=50), nullable=False),
        sa.Column("tries", sa.Integer(), nullable=False),
        when("last_at"),
        sa.PrimaryKeyConstraint("kind", "who", "network", name=op.f("pk_sign_in_failures")),
    )
    op.create_index(op.f("ix_sign_in_failures_last_at"), "sign_in_failures", ["last_at"])
    op.create_table(
        "control_log",
        sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False),
        when("at"),
        sa.Column("staff_id", sa.String(length=36), nullable=True),
        sa.Column("who", sa.String(length=80), nullable=False),
        sa.Column("roles", sa.String(length=80), nullable=False),
        sa.Column("what", sa.String(length=60), nullable=False),
        sa.Column("about", sa.String(length=120), nullable=False),
        sa.Column("before", sa.String(length=300), nullable=False),
        sa.Column("after", sa.String(length=300), nullable=False),
        sa.Column("reason", sa.String(length=300), nullable=False),
        sa.ForeignKeyConstraint(["staff_id"], ["staff.id"], name=op.f("fk_control_log_staff_id")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_control_log")),
    )
    # A user belongs to the whole Postgres, not to one database. So it is made
    # only where it is missing, and never dropped on the way back.
    op.execute(
        f"do $$ begin if not exists (select from pg_roles where rolname = '{APP}') "
        f"then create role {APP} nologin; end if; end $$"
    )
    op.execute(f"grant {APP} to current_user with inherit false, set true")
    op.execute(f"grant usage on schema public to {APP}")
    for table, may in MAY.items():
        op.execute(f"grant {may} on {table} to {APP}")


def downgrade() -> None:
    for table in ("control_log", "sign_in_failures", "staff_codes", "staff_sessions", "staff"):
        op.drop_table(table)
    op.execute(f"revoke all on faults, purpose from {APP}")
    op.execute(f"revoke usage on schema public from {APP}")
