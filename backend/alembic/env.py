from sqlalchemy import create_engine, pool

from alembic import context
from app import faults, purpose  # noqa: F401 -- each table is known once its module is loaded
from app.config import settings
from app.database import Base
from app.log_safety import protect_logs

protect_logs()


def run() -> None:
    # The address goes straight to the engine. Through Alembic's own settings a
    # "%" in a password would be read as something else.
    engine = create_engine(
        settings.database_url,
        poolclass=pool.NullPool,
        hide_parameters=True,
        # A change that can't get its lock gives up, and the old version stays live.
        connect_args={"connect_timeout": 10, "options": "-c timezone=UTC -c lock_timeout=10000"},
    )
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    raise SystemExit("Migrations run against a database, never on paper.")
run()
