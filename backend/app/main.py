"""Krama Home's server. It shares nothing with the school version."""

from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import faults
from app.config import settings
from app.database import get_db
from app.front_door import install_front_door
from app.log_safety import protect_logs

protect_logs()

# No page that lists the routes: nobody outside needs one.
app = FastAPI(title="Krama Home", docs_url=None, redoc_url=None, openapi_url=None)
install_front_door(app)
app.include_router(faults.router)


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    """Touches the database, so "ok" means that both are there."""
    db.execute(text("select 1"))
    return {"status": "ok", "build": settings.build}
