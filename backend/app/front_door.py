"""What every request passes before any route sees it, and how every failure
leaves: in one shape, with a sentence and a reference a person can read out.
"""

import logging
import secrets

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as NoConnectionFree
from starlette.datastructures import MutableHeaders
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import ClientDisconnect
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import settings
from app.errors import WORDS, Refused, code_for, sentence
from app.limits import counter
from app.log_safety import LOGGER
from app.network import network_of

logger = logging.getLogger(LOGGER)

REFERENCE_HEADER = "X-Request-ID"
KRAMA_HEADER = "X-Krama-Home"
# The child a family's page was opened for (app/children.py).
CHILD_HEADER = "X-Krama-Child"
BODY_LIMIT = 64 * 1024
# The few that may send more, each with a limit of its own in app/limits.py. A whole
# class in one packed file is half a megabyte today.
MAY_SEND_MORE = {("POST", "/api/control/courses/file"): (4 * 1024 * 1024, "question file")}
# What may pass without an Origin and our own header is listed, never what may
# not (T11). Render's health check sends neither. It is not counted either: a
# "too fast" there would read as a server that has died.
OPEN = {("GET", "/api/health"), ("HEAD", "/api/health")}

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    # Nothing here is ever kept by a browser or anything between.
    "Cache-Control": "no-store",
}

# No 0/O and no 1/I/L: it is read off a screen and said on the phone.
_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def new_reference() -> str:
    chars = "".join(secrets.choice(_LETTERS) for _ in range(8))
    return f"KH-{chars[:4]}-{chars[4:]}"


def reference_of(request: Request) -> str:
    return request.scope.setdefault("state", {}).setdefault("reference", new_reference())


def failure(request: Request, code: str, retry_after: int | None = None, **fill: str) -> JSONResponse:
    body = {"code": code, "message": sentence(request, code, retry_after, **fill), "reference": reference_of(request)}
    headers = {}
    if retry_after:
        body["retryAfterSeconds"] = retry_after
        headers["Retry-After"] = str(retry_after)
    return JSONResponse({"error": body}, status_code=WORDS[code].status, headers=headers)


# --- how a failure inside a route leaves ------------------------------------------


async def _refused(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if isinstance(exc, Refused):
        return failure(request, exc.code, exc.retry_after, **exc.fill)
    response = failure(request, code_for(exc.status_code))
    response.headers.update(exc.headers or {})
    return response


async def _not_read(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Never the framework's own answer: it sends back what was typed.
    return failure(request, "NOT_READ")


async def _busy(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Busy or no database [%s] %s", reference_of(request), type(exc).__name__, exc_info=exc)
    return failure(request, "BUSY")


# --- the layers -------------------------------------------------------------------


class Outside:
    """A reference and the security headers on every answer, whoever made it. The
    reference is always ours: one sent to us would be written into the log."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        reference = new_reference()
        scope.setdefault("state", {})["reference"] = reference

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers[REFERENCE_HEADER] = reference
                for name, value in SECURITY_HEADERS.items():
                    headers[name] = value
            await send(message)

        await self.app(scope, receive, send_with_headers)


class Gate:
    """Only our own two addresses, only with our own header, only so often, and
    only so much. It stands inside CORS: the browser's question before a call
    carries no header of ours, and a page can read a refusal only if CORS has
    signed it."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request = Request(scope, receive)
        try:
            answer, body = await self._check(request)
        except ClientDisconnect:
            return  # The page was closed while it was sending. Nobody is left to answer.
        if answer:
            return await answer(scope, receive, send)

        async def replay() -> Message:
            nonlocal body
            if body is None:
                return await receive()
            message, body = {"type": "http.request", "body": body, "more_body": False}, None
            return message

        started = False

        async def watched(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send(message)

        try:
            await self.app(scope, replay, watched)
        except Exception:
            # Caught here and not by the framework, whose own answer to a crash
            # leaves outside CORS, so the page could never read the sentence.
            logger.exception("Crash [%s] on %s %s", reference_of(request), request.method, route_of(request))
            if started:
                raise
            await failure(request, "BROKEN")(scope, receive, send)

    async def _check(self, request: Request) -> tuple[JSONResponse | None, bytes]:
        if (request.method, request.url.path) in OPEN:
            return None, b""
        if (
            request.headers.get("origin") not in (settings.families_origin, settings.control_origin)
            or request.headers.get(KRAMA_HEADER) != "1"
        ):
            return failure(request, "WRONG_ADDRESS"), b""
        wait = counter.wait("everything", network_of(request))
        if wait:
            return failure(request, "TOO_FAST", wait), b""
        most, own_limit = MAY_SEND_MORE.get((request.method, request.url.path), (BODY_LIMIT, None))
        wait = counter.wait(own_limit, network_of(request)) if own_limit else 0
        if wait:
            return failure(request, "TOO_FAST", wait), b""
        # Read here, and counted while it is read: what a caller says about the
        # length need not be true.
        body = b""
        async for chunk in request.stream():
            body += chunk
            if len(body) > most:
                return failure(request, "TOO_BIG"), b""
        return None, body


def route_of(request: Request) -> str:
    """The route's own pattern for the log, never the address with an id in it."""
    route = request.scope.get("route")
    return getattr(route, "path", "an address with no route")


def install_front_door(app: FastAPI) -> None:
    app.add_exception_handler(StarletteHTTPException, _refused)
    app.add_exception_handler(RequestValidationError, _not_read)
    app.add_exception_handler(NoConnectionFree, _busy)
    app.add_exception_handler(OperationalError, _busy)
    # The last one added is the outermost: Outside, then CORS, then the Gate.
    app.add_middleware(Gate)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.families_origin, settings.control_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type", KRAMA_HEADER, CHILD_HEADER],
        expose_headers=[REFERENCE_HEADER, "Retry-After"],
        # Our header makes the browser ask first. It need not ask each time.
        max_age=7200,
    )
    app.add_middleware(Outside)
