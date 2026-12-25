from collections.abc import Iterator

from sqlalchemy import MetaData, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

# The server works as this user of the database, which the migrations make. It
# has only what they give it, table by table: it can add a line to Change
# History, and can't change one or take one out (T8).
APP_ROLE = "krama_home_app"

engine = create_engine(
    settings.database_url,
    # A failing row's values stay out of the error's text, and so out of the log
    # (D1). Postgres adds its own copy, which app/log_safety.py takes out.
    hide_parameters=True,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=5,
    # A request that can't get a connection is told that we are busy. It is not
    # left waiting for half a minute.
    pool_timeout=10,
    connect_args={
        "connect_timeout": 5,
        "options": f"-c role={APP_ROLE} -c timezone=UTC -c statement_timeout=15000 -c lock_timeout=5000 "
        "-c idle_in_transaction_session_timeout=30000",
    },
)
# The owner of the tables. Only the migrations and make_ready.py use it.
owner_engine = create_engine(
    settings.database_url,
    poolclass=NullPool,
    hide_parameters=True,
    # A change that can't get its lock gives up, and the old version stays live.
    connect_args={"connect_timeout": 10, "options": "-c timezone=UTC -c lock_timeout=10000"},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    # Every rule in the database has a name we chose, so a later migration can
    # find it on any computer.
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_N_name)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_N_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db
