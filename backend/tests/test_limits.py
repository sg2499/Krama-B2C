"""How often, counted for a network nobody can make up (R4, S6)."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import Request

from app import limits
from app.limits import LIMITS, Counter
from app.network import UNKNOWN_NETWORK, network_of
from tests.conftest import HOME

ALLOWED = LIMITS["faults"].times


def send(client, times, **headers):
    return [client.post("/api/faults", json={}, headers=headers).status_code for _ in range(times)]


def test_one_over_the_limit_is_told_when_to_come_back(home):
    assert set(send(home, ALLOWED)) == {204}
    over = home.post("/api/faults", json={})
    error = over.json()["error"]
    assert over.status_code == 429
    assert 0 < error["retryAfterSeconds"] <= 60
    assert over.headers["retry-after"] == str(error["retryAfterSeconds"])
    assert "about a minute" in error["message"] and "{" not in error["message"]


def test_another_network_is_not_held_up(home):
    send(home, ALLOWED + 1)
    assert send(home, 1, **{"CF-Connecting-IP": "198.51.100.4"}) == [204]


@pytest.mark.parametrize("header", ["X-Forwarded-For", "X-Real-IP", "True-Client-IP", "Forwarded", "Fly-Client-IP"])
def test_a_made_up_address_changes_nothing(home, header):
    send(home, ALLOWED)
    assert send(home, 3, **{header: "198.51.100.9"}) == [429, 429, 429]


def test_without_a_trusted_address_everyone_shares_one_count(home):
    codes = [
        home.post(
            "/api/faults", json={}, headers={"CF-Connecting-IP": "", "X-Forwarded-For": f"198.51.100.{n}"}
        ).status_code
        for n in range(ALLOWED + 1)
    ]
    assert codes == [204] * ALLOWED + [429]


def test_a_new_ipv6_address_in_one_home_is_the_same_home(home):
    codes = [send(home, 1, **{"CF-Connecting-IP": f"2001:db8:1:2::{n:x}"})[0] for n in range(1, ALLOWED + 2)]
    assert codes == [204] * ALLOWED + [429]
    assert send(home, 1, **{"CF-Connecting-IP": "2001:db8:1:3::1"}) == [204]


@pytest.mark.parametrize(
    ("given", "counts_as"),
    [
        ("203.0.113.7", "203.0.113.7"),
        ("::ffff:203.0.113.7", "203.0.113.7"),
        ("2001:db8::5", "2001:db8::/64"),
        ("junk", UNKNOWN_NETWORK),
    ],
)
def test_what_an_address_counts_as(given, counts_as):
    scope = {"type": "http", "headers": [(b"cf-connecting-ip", given.encode())], "client": ("10.0.0.1", 1)}
    assert network_of(Request(scope)) == counts_as


def test_every_call_has_a_limit(home, monkeypatch):
    monkeypatch.setitem(LIMITS, "everything", limits.Limit(3, 60))
    assert [home.get("/api/nothing").status_code for _ in range(4)] == [404, 404, 404, 429]


def test_the_count_goes_by_time_and_a_refused_try_is_free():
    now = [1000.0]
    counter = Counter(lambda: now[0])
    assert [counter.wait("faults", "a") for _ in range(ALLOWED)] == [0] * ALLOWED
    assert [counter.wait("faults", "a") for _ in range(50)] == [60] * 50
    now[0] += 59.5
    assert counter.wait("faults", "a") == 1
    now[0] += 0.5
    assert counter.wait("faults", "a") == 0


def test_the_count_forgets_those_who_have_gone():
    now = [0.0]
    counter = Counter(lambda: now[0])
    for n in range(5000):
        counter.wait("faults", str(n))
    now[0] = 200
    counter.wait("faults", "last")
    assert len(counter._seen) == 1


def test_many_at_once_are_all_counted():
    counter = Counter()
    with ThreadPoolExecutor(16) as pool:
        waits = list(pool.map(lambda _: counter.wait("faults", "a"), range(400)))
    assert waits.count(0) == ALLOWED


def test_a_route_can_only_name_a_limit_that_exists():
    with pytest.raises(AssertionError):
        limits.limited("nothing")
    assert HOME["CF-Connecting-IP"]
