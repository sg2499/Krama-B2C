"""Every route says who may call it, or the server doesn't start (F4, T17).

A route is behind staff_only(...), current_child or current_joining, or it is
named here. This is a list of what may be open, so a new route that says nothing
stops the server, and the version that is live stays live.
"""

from collections.abc import Iterator

from fastapi import FastAPI
from fastapi.routing import iter_route_contexts

from app.children import CHILD, from_home
from app.joining.routes import HALFWAY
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
# The same for a child, and only from the families' own address.
AT_THE_FAMILIES_DOOR = {
    ("POST", "/api/child/sign-in"),
    ("GET", "/api/join"),
    ("POST", "/api/join/start"),
}
# The one call that need not say which child its page was opened for: it is how a
# page finds out.
ASKS_WHO = {("GET", "/api/child/me")}


class NoRule(RuntimeError):
    """The server must not start."""


def _asked_first(dependant) -> Iterator[object]:
    for one in dependant.dependencies:
        yield one.call
        yield from _asked_first(one)


def rules(app: FastAPI) -> dict[tuple[str, str], frozenset[Role] | str]:
    """Each route, with the roles that may call it, or "child", "joining", "anyone",
    "at the door" or "at the families' door"."""
    found: dict[tuple[str, str], frozenset[Role] | str] = {}
    named = ANYONE | AT_THE_DOOR | AT_THE_FAMILIES_DOOR
    for route in iter_route_contexts(app.routes):
        # The framework's own pages have none to ask, so one of those is a stop too.
        dependant = getattr(route.original_route, "dependant", None)
        asked = list(_asked_first(dependant)) if dependant else []
        checks = [check for check in asked if hasattr(check, "may")]
        may = [check.may for check in checks]
        for method in route.methods:
            this = (method, route.path)
            if may == [CHILD] and hasattr(checks[0], "asks_nothing_first") != (this in ASKS_WHO):
                raise NoRule(f"{method} {route.path} doesn’t compare the child with the page.")
            if may in ([CHILD], [HALFWAY]) and "{" in route.path:
                # The first record that is asked for by its number brings one shared
                # function that says whose it is (F2, F3). Until then there is none.
                raise NoRule(f"{method} {route.path} takes a number, and nothing says whose record it is.")
            if len(may) == 1 and this not in named:
                found[this] = may[0]
            elif not may and this in ANYONE:
                found[this] = "anyone"
            elif not may and this in AT_THE_DOOR and from_control in asked:
                found[this] = "at the door"
            elif not may and this in AT_THE_FAMILIES_DOOR and from_home in asked:
                found[this] = "at the families’ door"
            else:
                raise NoRule(f"{method} {route.path} doesn’t say, in one place, who may call it.")
    return found
