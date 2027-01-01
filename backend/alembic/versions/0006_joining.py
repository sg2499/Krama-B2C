"""joining: a parent's email, codes, messages to send, invitations and the switch"""

import sqlalchemy as sa

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

# Written out here and not read from the app: a later change there must not
# change what this step did.
APP = "krama_home_app"
MAY = {
    # What a parent has typed so far has to be wiped, so it can be.
    "joinings": "select, insert, update, delete",
    "codes": "select, insert, update, delete",
    "outbox": "select, insert, update, delete",
    # What it is and how long it lasts stay as they were made.
    "invitations": "select, insert, update (used_at, taken_back_at)",
    "switches": "select, insert, update",
}


def when(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade() -> None:
    op.add_column("parents", sa.Column("email_sealed", sa.Text(), nullable=True))
    op.add_column("parents", sa.Column("email_mark", sa.String(length=64), nullable=True))
    op.add_column("parents", when("confirmed_at", nullable=True))
    op.create_check_constraint(
        op.f("ck_parents_email"), "parents", "num_nulls(email_sealed, email_mark, confirmed_at) in (0, 3)"
    )
    op.create_unique_constraint(op.f("uq_parents_email_mark_is_test"), "parents", ["email_mark", "is_test"])
    op.create_table(
        "invitations",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("code_mark", sa.String(length=64), nullable=False),
        sa.Column("ends_with", sa.String(length=4), nullable=False),
        when("made_at"),
        when("ends_at"),
        when("used_at", nullable=True),
        when("taken_back_at", nullable=True),
        sa.CheckConstraint("used_at is null or taken_back_at is null", name=op.f("ck_invitations_one_end")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_invitations")),
        sa.UniqueConstraint("code_mark", name=op.f("uq_invitations_code_mark")),
    )
    op.create_table(
        "joinings",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("cookie_mark", sa.String(length=64), nullable=False),
        when("started_at"),
        sa.Column("invitation_id", sa.String(length=36), nullable=True),
        sa.Column("typed", sa.Text(), nullable=True),
        sa.Column("email_mark", sa.String(length=64), nullable=True),
        when("confirmed_at", nullable=True),
        sa.Column("wording", sa.String(length=40), nullable=True),
        sa.Column("buddy", sa.Boolean(), nullable=True),
        when("said_at", nullable=True),
        sa.Column("names_tried", sa.Integer(), nullable=False),
        when("finished_at", nullable=True),
        sa.CheckConstraint("num_nulls(wording, buddy, said_at) in (0, 3)", name=op.f("ck_joinings_said")),
        sa.CheckConstraint(
            "finished_at is null or num_nonnulls(typed, email_mark, confirmed_at, said_at, invitation_id) = 0",
            name=op.f("ck_joinings_bare_once_finished"),
        ),
        sa.ForeignKeyConstraint(["invitation_id"], ["invitations.id"], name=op.f("fk_joinings_invitation_id")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_joinings")),
        sa.UniqueConstraint("cookie_mark", name=op.f("uq_joinings_cookie_mark")),
    )
    op.create_index(op.f("ix_joinings_started_at"), "joinings", ["started_at"])
    op.create_table(
        "codes",
        sa.Column("purpose", sa.String(length=20), nullable=False),
        sa.Column("whose", sa.String(length=36), nullable=False),
        sa.Column("sent_to", sa.String(length=64), nullable=False),
        sa.Column("code_mark", sa.String(length=64), nullable=False),
        when("made_at"),
        when("ends_at"),
        sa.Column("tries", sa.SmallInteger(), nullable=False),
        when("used_at", nullable=True),
        sa.CheckConstraint("purpose in ('joining')", name=op.f("ck_codes_purpose")),
        sa.CheckConstraint("tries between 0 and 5", name=op.f("ck_codes_tries")),
        sa.PrimaryKeyConstraint("purpose", "whose", name=op.f("pk_codes")),
    )
    op.create_table(
        "outbox",
        sa.Column("id", sa.Integer(), sa.Identity(always=True), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("sealed", sa.Text(), nullable=True),
        sa.Column("state", sa.String(length=12), nullable=False),
        when("made_at"),
        when("not_before"),
        when("not_after"),
        sa.Column("tries", sa.SmallInteger(), nullable=False),
        sa.Column("claim", sa.String(length=36), nullable=True),
        when("claimed_at", nullable=True),
        when("done_at", nullable=True),
        sa.Column("why", sa.String(length=60), nullable=False),
        sa.CheckConstraint("kind in ('code')", name=op.f("ck_outbox_kind")),
        sa.CheckConstraint(
            "state in ('waiting', 'sending', 'sent', 'refused', 'too late', 'not allowed', 'not known')",
            name=op.f("ck_outbox_state"),
        ),
        # Who it was for and what it said are kept only until it is done with.
        sa.CheckConstraint(
            "(state in ('waiting', 'sending')) = (sealed is not null) and (sealed is null) = (done_at is not null)",
            name=op.f("ck_outbox_wiped_once_done"),
        ),
        sa.CheckConstraint(
            "state <> 'sending' or (claim is not null and claimed_at is not null)", name=op.f("ck_outbox_claimed")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_outbox")),
    )
    op.create_index(op.f("ix_outbox_state"), "outbox", ["state"])
    op.create_table(
        "switches",
        sa.Column("name", sa.String(length=20), nullable=False),
        sa.Column("set_to", sa.String(length=20), nullable=False),
        when("changed_at"),
        sa.PrimaryKeyConstraint("name", name=op.f("pk_switches")),
    )
    # A made-up parent goes only into a database of made-up families, and a real
    # one only into a database of real ones. One that doesn't say takes neither.
    op.execute(
        "create function parent_belongs_here() returns trigger language plpgsql as $$ begin "
        "if (select holds from purpose) is distinct from (case when new.is_test then 'made-up' else 'real' end) then "
        "raise exception 'a parent of the other kind' using errcode = 'check_violation'; "
        "end if; return new; end $$"
    )
    op.execute(
        "create trigger parent_belongs_here before insert or update of is_test on parents "
        "for each row execute function parent_belongs_here()"
    )
    # Somebody's own word that they are an adult is enough for a made-up child only.
    op.execute(
        "create function adult_was_checked() returns trigger language plpgsql as $$ begin "
        "if new.adult_by = 'declared' and not exists (select from children where id = new.child_id and is_test) then "
        "raise exception 'nobody checked that this is an adult' using errcode = 'check_violation'; "
        "end if; return new; end $$"
    )
    op.execute(
        "create trigger adult_was_checked before insert on consents for each row execute function adult_was_checked()"
    )
    for table, may in MAY.items():
        op.execute(f"grant {may} on {table} to {APP}")


def downgrade() -> None:
    op.execute("drop trigger adult_was_checked on consents")
    op.execute("drop function adult_was_checked()")
    op.execute("drop trigger parent_belongs_here on parents")
    op.execute("drop function parent_belongs_here()")
    for table in ("switches", "outbox", "codes", "joinings", "invitations"):
        op.drop_table(table)
    op.drop_constraint(op.f("uq_parents_email_mark_is_test"), "parents")
    op.drop_constraint(op.f("ck_parents_email"), "parents")
    for column in ("confirmed_at", "email_mark", "email_sealed"):
        op.drop_column("parents", column)
