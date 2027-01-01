"""Messages to parents: each once, none twice, and nobody's address left behind (W2, D1, D5)."""

import logging
import threading
from dataclasses import replace
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text, update
from sqlalchemy.exc import IntegrityError

from app import outbox
from app.config import settings
from app.database import SessionLocal, owner_engine
from app.joining import gate
from app.main import app
from app.outbox import Message, Worker, put, send_one, tidy
from tests.a_parent import NOT_KNOWN, NOT_SENT, REFUSED, A_Parent
from tests.conftest import mark_database
from tests.test_joining import at_once


def write(to="meera@example.com", lasts=10):
    with SessionLocal() as db:
        put(db, outbox.CODE, to, "A subject", "A body", timedelta(minutes=lasts))
        db.commit()


def rows(*columns):
    with SessionLocal() as db:
        return [tuple(row) for row in db.execute(select(*columns).order_by(Message.id))]


def states():
    return [state for (state,) in rows(Message.state)]


def test_it_goes_out_once_and_leaves_nothing_behind(joining_open):
    write()
    assert send_one() and not send_one()
    assert joining_open.came == [("meera@example.com", "A subject", "A body")]
    assert rows(Message.state, Message.sealed, Message.why) == [("sent", None, "")]


def test_a_message_that_isn_t_saved_is_never_sent(joining_open):
    with SessionLocal() as db:
        put(db, outbox.CODE, "meera@example.com", "s", "b", timedelta(minutes=1))
        db.flush()
        db.rollback()
    assert not send_one() and not joining_open.came


def test_two_workers_at_once_send_each_one_once(joining_open):
    """As when a new version goes live and the old one is still there."""
    for _ in range(12):
        write()

    def until_done(_):
        while send_one():
            pass

    at_once(4, until_done)
    assert len(joining_open.came) == 12 and states() == ["sent"] * 12


def test_cut_off_in_the_middle_it_is_not_known_and_never_sent_again(joining_open, monkeypatch, time):
    """Killed after the letter went out and before it was written down."""
    write()
    with monkeypatch.context() as killed, pytest.raises(ZeroDivisionError):
        killed.setattr(outbox, "_say", lambda *_: 1 / 0)
        send_one()
    assert len(joining_open.came) == 1 and states() == ["sending"]
    # A new process that has just started leaves it: the old one may still be at it.
    tidy()
    assert states() == ["sending"] and not send_one()
    with owner_engine.begin() as owner:
        owner.execute(text("update outbox set claimed_at = claimed_at - interval '6 minutes'"))
    tidy()
    assert states() == ["not known"] and not send_one() and len(joining_open.came) == 1


def test_an_old_claim_becomes_not_known(joining_open, time):
    write()
    with SessionLocal() as db:
        claimed = outbox._claim(db)
        number, claim = claimed.id, claimed.claim
    time.go(minutes=4)
    tidy()
    assert states() == ["sending"]
    time.go(minutes=2)
    tidy()
    assert rows(Message.state, Message.why, Message.sealed) == [("not known", "cut off", None)]
    # The one who had it comes back late. It is no longer theirs to say.
    with SessionLocal() as db:
        outbox._say(db, number, claim, "sent")
    assert states() == ["not known"] and not send_one() and not joining_open.came


def test_only_whoever_claimed_it_may_say_what_became_of_it(joining_open, time):
    write()
    with SessionLocal() as db:
        number = outbox._claim(db).id
        outbox._say(db, number, "somebody else", "sent")
    assert states() == ["sending"]


@pytest.mark.parametrize(("answer", "state"), [(REFUSED("550"), "refused"), (NOT_KNOWN("TimeoutError"), "not known")])
def test_a_no_or_a_lost_line_is_written_down_and_not_tried_again(answer, state, joining_open, time):
    write()
    joining_open.answer = answer
    assert send_one()
    time.go(minutes=1)
    assert not send_one()
    assert rows(Message.state, Message.sealed, Message.why) == [(state, None, str(answer))]


def test_one_that_certainly_didn_t_go_is_tried_again_until_it_is_too_late(joining_open, time):
    write()
    joining_open.answer = NOT_SENT("ConnectionRefusedError")
    assert send_one() and not send_one(), "it waits a little first"
    time.go(seconds=21)
    joining_open.answer = None
    assert send_one() and len(joining_open.came) == 1
    write()
    joining_open.answer = NOT_SENT("421")
    for _ in range(40):
        time.go(seconds=21)
        send_one()
    assert states() == ["sent", "too late"] and len(joining_open.came) == 1


def test_a_code_that_has_run_out_is_not_sent(joining_open, time):
    write()
    time.go(minutes=10)
    send_one()
    assert states() == ["too late"] and not joining_open.came


@pytest.mark.parametrize(("holds", "goes"), [("made-up", False), (None, False), ("real", True)])
def test_in_the_trial_only_the_list_is_written_to(holds, goes, joining_open):
    """Asked again here, whoever wrote the message."""
    mark_database(holds)
    write("somebody.else@example.com")
    assert send_one()
    assert states() == ["sent" if goes else "not allowed"] and bool(joining_open.came) is goes


def test_with_no_email_set_up_nothing_is_touched_and_what_is_in_it_still_goes(joining_open, monkeypatch, time):
    write()
    for module in (outbox, gate):
        monkeypatch.setattr(module, "settings", replace(settings, mail=None))
    assert not send_one() and states() == ["waiting"]
    time.go(minutes=11)
    tidy()
    assert rows(Message.state, Message.sealed) == [("too late", None)]


def test_an_old_line_is_forgotten_after_a_month(joining_open, time):
    write()
    send_one()
    time.go(hours=29 * 24)
    tidy()
    assert states() == ["sent"]
    time.go(hours=49)
    tidy()
    assert states() == []


def test_the_database_keeps_no_address_of_a_message_that_is_done(joining_open):
    write()
    for wrong in ("state = 'sent'", "state = 'sent', done_at = now()", "sealed = null", "state = 'sending'"):
        with pytest.raises(IntegrityError), owner_engine.begin() as owner:
            owner.execute(text(f"update outbox set {wrong}"))


def test_no_address_and_no_code_ever_reaches_the_log(joining_open, caplog, time, monkeypatch):
    """What the other side answers has the address in it."""
    parent = A_Parent(joining_open, time)
    joining_open.answer = ValueError(f"550 {parent.email}")
    worker = Worker()
    with caplog.at_level(logging.DEBUG, logger="krama_home"):
        parent.post("start", name=parent.name, email=parent.email)
        monkeypatch.setattr(outbox, "LOOKS_EVERY", 0.01)
        threading.Thread(target=worker.run, daemon=True).start()
        for _ in range(200):
            if "stumbled" in caplog.text:
                break
            threading.Event().wait(0.02)
        worker._over.set()
    assert "The worker stumbled" in caplog.text and "ValueError" in caplog.text
    assert "meera" not in caplog.text.lower()


def test_a_fault_doesn_t_stop_the_worker(joining_open, monkeypatch):
    """It goes on with the next one."""
    write()
    write()
    went, real = [], outbox.keys.open_contact

    def once_broken(*given):
        went.append(1)
        return 1 / 0 if len(went) == 1 else real(*given)

    monkeypatch.setattr(outbox.keys, "open_contact", once_broken)
    monkeypatch.setattr(outbox, "LOOKS_EVERY", 0.01)
    worker = Worker()
    thread = threading.Thread(target=worker.run, daemon=True)
    thread.start()
    for _ in range(200):
        if joining_open.came:
            break
        threading.Event().wait(0.02)
    worker.finish()
    thread.join(5)
    assert len(joining_open.came) == 1 and not thread.is_alive()


def test_it_starts_and_ends_with_the_server(monkeypatch):
    did = []
    monkeypatch.setattr(Worker, "start", lambda self: did.append("start"))
    monkeypatch.setattr(Worker, "finish", lambda self: did.append("finish"))
    with TestClient(app):
        assert did == ["start"]
    assert did == ["start", "finish"]


def test_a_joining_wakes_it_only_once_everything_is_saved(joining_open, time, monkeypatch):
    seen = []
    monkeypatch.setattr(outbox, "wake", lambda: seen.append(states()))
    A_Parent(joining_open, time).post("start", name="Meera", email="meera@example.com")
    assert seen == [["waiting"]]


def test_a_claim_is_saved_before_a_word_goes_out(joining_open, monkeypatch):
    write()
    seen = []
    monkeypatch.setattr(outbox.mail, "send", lambda *_: seen.append(states()))
    send_one()
    assert seen == [["sending"]]


def test_nobody_else_can_take_one_that_is_claimed(joining_open):
    write()
    with SessionLocal() as db:
        assert outbox._claim(db)
        db.execute(update(Message).values(tries=Message.tries))
        db.rollback()
        assert outbox._claim(db) is None
