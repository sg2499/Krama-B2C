from alembic import context
from app import children, control_log, faults, outbox, purpose, staff, tries  # noqa: F401 -- each table is known once its module is loaded
from app.courses import tables  # noqa: F401
from app.database import Base, owner_engine
from app.log_safety import protect_logs

protect_logs()


def run() -> None:
    with owner_engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    raise SystemExit("Migrations run against a database, never on paper.")
run()
