"""Every route says who may call it, or the server doesn't start (F4, T17).

A route is either behind staff_only(...), or named here. This is a list of what
may be open, so a new route that says nothing stops the server, and the version
that is live stays live.
"""

from collections.abc import Iterator

from fastapi import FastAPI
from fastapi.routing import iter_route_contexts

from app.staff import Role, from_control

ANYONE = {
    ("GET", "/api/health"),
    ("HEAD", "/api/health"),
    ("POST", "/api/faults"),
}
# Before anyone is signed in, and only from Krama Control's own address.
AT_THE_DOOR = {
    ("POST", "/api/staff/sign-in"),
    ("POST", "/api/staff/sign-in/code"),
    ("POST", "/api/staff/start"),
    ("POST", "/api/staff/start/finish"),
}


class NoRule(RuntimeError):
    """The server must not start."""


def _asked_first(dependant) -> Iterator[object]:
    for one in dependant.dependencies:
        yield one.call
        yield from _asked_first(one)


def rules(app: FastAPI) -> dict[tuple[str, str], frozenset[Role] | str]:
    """Each route, with the roles that may call it, "anyone" or "at the door"."""
    found: dict[tuple[str, str], frozenset[Role] | str] = {}
    for route in iter_route_contexts(app.routes):
        # The framework's own pages have none to ask, so one of those is a stop too.
        dependant = getattr(route.original_route, "dependant", None)
        asked = list(_asked_first(dependant)) if dependant else []
        may = [check.may for check in asked if hasattr(check, "may")]
        for method in route.methods:
            this = (method, route.path)
            if len(may) == 1 and this not in ANYONE | AT_THE_DOOR:
                found[this] = may[0]
            elif not may and this in ANYONE:
                found[this] = "anyone"
            elif not may and this in AT_THE_DOOR and from_control in asked:
                found[this] = "at the door"
            else:
                raise NoRule(f"{method} {route.path} doesn’t say, in one place, who may call it.")
    return found
