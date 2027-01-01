"""A parent who is joining, with a phone and an inbox. Everything goes through the
server and the worker, the way it will (T10)."""

import re

from fastapi.testclient import TestClient

from app import mail, outbox
from app.joining.wording import CURRENT
from app.main import app
from tests.conftest import HOME

PASSWORD = "paper kite river"
CHILD = {"firstName": "Anaya", "board": "CBSE", "classLevel": "5"}


class Inbox:
    """Where the mail company would put it. Nothing leaves this computer."""

    def __init__(self) -> None:
        self.came: list[tuple[str, str, str]] = []
        self.answer: Exception | None = None

    def send(self, _mail, to, subject, body, number) -> None:
        if self.answer:
            raise self.answer
        self.came.append((to, subject, body))

    def to(self, email: str) -> list[str]:
        return [body for to, _, body in self.came if to == email]


class A_Parent:
    def __init__(self, inbox: Inbox, time, email: str = "meera@example.com", name: str = "Meera") -> None:
        self.inbox, self.time, self.email, self.name = inbox, time, email, name
        self.phone = self.another()

    def another(self, network: str = "203.0.113.7") -> TestClient:
        return TestClient(
            app,
            base_url="https://api.test",
            headers={**HOME, "CF-Connecting-IP": network, "User-Agent": "Chrome/1 Android"},
        )

    def post(self, step: str, **sent):
        return self.phone.post(f"/api/join/{step}", json=sent)

    def start(self, **more):
        got = self.post("start", **{"name": self.name, "email": self.email, **more})
        outbox.send_one()
        return got

    def code(self) -> str:
        return re.findall(r"^\d{6}$", self.inbox.to(self.email)[-1], re.MULTILINE)[0]

    def wrong_code(self) -> str:
        return f"{(int(self.code()) + 1) % 1_000_000:06d}"

    def confirm(self, code: str | None = None):
        return self.post("confirm", code=code or self.code())

    def say(self, buddy: bool = True, **more):
        return self.post("say", **{"wording": CURRENT, "account": True, "buddy": buddy, **more})

    def child(self, **more):
        return self.post("child", **{**CHILD, **more})

    def finish(self, sign_in_name: str = "anaya.k", password: str = PASSWORD):
        return self.post("finish", signInName=sign_in_name, password=password)

    def as_far_as_finish(self, buddy: bool = True, **start):
        """Every step but the last one, each of them right."""
        for got in (self.start(**start), self.confirm(), self.say(buddy), self.child()):
            assert got.status_code == 200, got.text
        return self

    def has(self) -> dict | None:
        return self.phone.get("/api/join").json()["joining"]


NOT_SENT, REFUSED, NOT_KNOWN = mail.NotSent, mail.Refused, mail.NotKnown
