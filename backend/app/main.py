"""Krama Home's server. It shares nothing with the school version."""

from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import child_routes, control, faults, staff_sign_in
from app.config import settings
from app.courses import chapter_routes
from app.courses import routes as courses
from app.database import get_db
from app.front_door import install_front_door
from app.log_safety import protect_logs
from app.who_may_call import rules

protect_logs()

# No page that lists the routes: nobody outside needs one.
app = FastAPI(title="Krama Home", docs_url=None, redoc_url=None, openapi_url=None)
install_front_door(app)
app.include_router(faults.router)
app.include_router(staff_sign_in.router)
app.include_router(child_routes.router)
app.include_router(control.router)
app.include_router(courses.router)
app.include_router(chapter_routes.router)


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    """Touches the database, so "ok" means that both are there."""
    db.execute(text("select 1"))
    return {"status": "ok", "build": settings.build}


rules(app)
