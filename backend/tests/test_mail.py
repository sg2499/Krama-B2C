"""One email, handed over to a mail server on this computer that answers as a
real one does, with a real lock on the line. What matters is which of three things
each ending is: not sent, never will be, or nobody can know."""

import email
import socketserver
import ssl
import threading
from datetime import UTC, datetime, timedelta
from email.policy import default

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

from app import mail
from app.config import Mail

BODY = "A first line that’s long enough.\n\n123456\n\n.\nA line with one dot above it."


@pytest.fixture(scope="module")
def locks(tmp_path_factory):
    key, name = (
        ec.generate_private_key(ec.SECP256R1()),
        x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")]),
    )
    now = datetime.now(UTC)
    made = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(1)
        .not_valid_before(now - timedelta(days=1))
        .not_valid_after(now + timedelta(days=1))
        .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost")]), critical=False)
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
        .sign(key, hashes.SHA256())
    )
    file = tmp_path_factory.mktemp("lock") / "both.pem"
    file.write_bytes(
        key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
        + made.public_bytes(serialization.Encoding.PEM)
    )
    return file


@pytest.fixture
def server(locks, monkeypatch):
    """It says yes to everything but what a test gives another answer to. None means
    that the line is cut there."""
    answers: dict[str, str | None] = {}
    got = {"letters": [], "said": [], "open": []}

    class Talks(socketserver.StreamRequestHandler):
        def say(self, line):
            self.wfile.write(line.encode() + b"\r\n")

        def handle(self):
            self.say("220 here")
            locked = False
            while line := self.rfile.readline().decode().strip():
                word = line.split(":")[0].split()[0].upper()
                got["said"].append(line)
                if not locked and word not in ("EHLO", "STARTTLS"):
                    got["open"].append(line)
                answer = answers.get(word, "")
                if answer is None:
                    return
                if answer:
                    self.say(answer)
                elif word == "EHLO":
                    self.say("250-here\r\n250 AUTH PLAIN" if locked else "250-here\r\n250 STARTTLS")
                elif word == "STARTTLS":
                    self.say("220 go on")
                    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
                    context.load_cert_chain(locks)
                    self.request = context.wrap_socket(self.request, server_side=True)
                    self.setup()
                    locked = True
                elif word == "DATA":
                    self.say("354 go on")
                    letter = b""
                    while not letter.endswith(b"\r\n.\r\n"):
                        letter += self.rfile.readline()
                    got["letters"].append(letter[:-5].replace(b"\r\n..", b"\r\n."))
                    after = answers.get("LETTER", "250 kept")
                    if after is None:
                        return
                    self.say(after)
                else:
                    self.say("235 yes" if word == "AUTH" else "250 yes")

    with socketserver.ThreadingTCPServer(("localhost", 0), Talks) as listens:
        listens.daemon_threads = True
        # A line that is cut from the other end is what some of these are about.
        listens.handle_error = lambda *_: None
        threading.Thread(target=listens.serve_forever, daemon=True).start()
        monkeypatch.setattr(mail, "PORT", listens.server_address[1])
        monkeypatch.setattr(mail, "SECONDS", 5)
        real = ssl.create_default_context
        monkeypatch.setattr(ssl, "create_default_context", lambda: real(cafile=str(locks)))
        yield answers, got
        listens.shutdown()


def send():
    who = Mail("localhost", "a-name", "a-password", "codes@home.krama.example", frozenset())
    mail.send(who, "meera@example.com", "Your code for Krama Home", BODY, "the-number")


def test_a_letter_arrives_as_it_was_written(server):
    _, got = server
    send()
    letter = email.message_from_bytes(got["letters"][0], policy=default)
    assert letter["From"] == "Krama Home <codes@home.krama.example>" and letter["To"] == "meera@example.com"
    assert letter["Subject"] == "Your code for Krama Home" and letter["Message-ID"] == "<the-number@home.krama.example>"
    assert letter.get_content().replace("\r\n", "\n").strip() == BODY and letter.get_content_type() == "text/plain"
    assert got["letters"][0].count(b"\n") == got["letters"][0].count(b"\r\n"), "some servers refuse other line ends"
    assert "from:<codes@home.krama.example>" in " ".join(got["said"]).lower()


def test_the_name_and_password_are_said_only_once_the_line_is_locked(server):
    _, got = server
    send()
    assert not got["open"]


def test_a_server_that_can_t_prove_who_it_is_gets_nothing(server, monkeypatch):
    _, got = server
    real = ssl.SSLContext
    monkeypatch.setattr(ssl, "create_default_context", lambda: real(ssl.PROTOCOL_TLS_CLIENT))
    with pytest.raises(mail.NotSent, match="SSLCertVerificationError"):
        send()
    assert not got["letters"] and not got["open"]


@pytest.mark.parametrize(
    ("where", "answer", "ending"),
    [
        ("STARTTLS", "454 not now", mail.NotSent),
        ("AUTH", "535 meera@example.com who?", mail.NotSent),
        ("MAIL", "451 later", mail.NotSent),
        ("RCPT", "550 meera@example.com isn't here", mail.Refused),
        ("RCPT", "421 later", mail.NotSent),
        ("RCPT", None, mail.NotSent),
        ("DATA", "554 no", mail.Refused),
        ("DATA", "451 later", mail.NotSent),
        ("LETTER", "554 meera@example.com isn't on the list", mail.Refused),
        ("LETTER", "451 later", mail.NotSent),
        # The letter went out and the line was cut. It may be in the inbox.
        ("LETTER", None, mail.NotKnown),
    ],
)
def test_every_ending_is_one_of_three_and_never_says_who(where, answer, ending, server):
    answers, got = server
    answers[where] = answer
    with pytest.raises(ending) as error:
        send()
    assert type(error.value) is ending and "meera" not in str(error.value) and str(error.value)
    assert bool(got["letters"]) is (where == "LETTER")


def test_a_company_that_can_t_be_reached_is_certainly_not_sent(monkeypatch):
    monkeypatch.setattr(mail, "PORT", 1)
    with pytest.raises(mail.NotSent, match="ConnectionRefusedError"):
        send()


def test_a_line_with_no_lock_is_never_used(server):
    """One between us and them could leave the lock out of the answer."""
    answers, got = server
    answers["EHLO"] = "250 here, with no lock"
    with pytest.raises(mail.NotSent):
        send()
    assert not got["open"]


def test_all_the_steps_together_are_over_before_a_claim_is_old():
    from app.outbox import STUCK_AFTER

    steps = 9  # connecting, two hellos, the lock, the name, from, to, the letter, its answer
    assert mail.SECONDS * steps < STUCK_AFTER.total_seconds()
