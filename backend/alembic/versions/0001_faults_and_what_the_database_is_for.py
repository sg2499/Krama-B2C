"""faults and what the database is for"""

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "faults",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("page", sa.String(length=80), nullable=False),
        sa.Column("kind", sa.String(length=40), nullable=False),
        sa.Column("build", sa.String(length=7), nullable=False),
        sa.Column("place", sa.String(length=40), nullable=False),
        sa.Column("times", sa.Integer(), nullable=False),
        sa.Column("first_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("times > 0", name=op.f("ck_faults_times")),
        sa.PrimaryKeyConstraint("day", "page", "kind", "build", "place", name=op.f("pk_faults")),
    )
    op.create_table(
        "purpose",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("holds", sa.String(length=10), nullable=False),
        sa.Column("written_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("holds in ('made-up', 'real')", name=op.f("ck_purpose_holds")),
        sa.CheckConstraint("id = 1", name=op.f("ck_purpose_one_row")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_purpose")),
    )


def downgrade() -> None:
    op.drop_table("purpose")
    op.drop_table("faults")
