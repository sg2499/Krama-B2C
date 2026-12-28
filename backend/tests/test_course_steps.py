"""Which step a question may be used in, and when a skill has enough (Q7)."""

import itertools
import random
from collections import Counter

import pytest

from app.courses.steps import ALL_NEEDED, IN_A_CHECK, NEEDS, STAGES, Step, could_have_enough, has_enough, propose
from app.courses.wording import answer_in_hint, answer_in_question, kind_of, label_of, not_simplest, says_again
from tests.a_course import QUESTION, ask, choice


def test_what_one_child_may_need():
    """H1's rule: every step once, and two more for a fresh check."""
    assert NEEDS == {"start": 2, "practise": 3, "apply": 1, "fix": 1, "check": 6} and ALL_NEEDED == 13
    assert set(STAGES.values()) == set(Step)


def by_hand(kinds, *, move):
    """The same question asked the slow way: every way there is. The fewest questions
    moved, when the checks may be alike and when they may not."""
    fewest: dict[bool, int] = {}
    for way in itertools.product(Step, repeat=len(kinds)):
        filled, unlike, moved = Counter(), 0, 0
        for step, written in zip(way, kinds.values(), strict=True):
            total, own = sum(written.values()), written.get(step, 0)
            usable = total if move else own
            if not usable:
                break
            moved += total - own
            filled[step] += usable
            unlike += min(usable, IN_A_CHECK) if step is Step.CHECK else 0
        else:
            if all(filled[s] >= n for s, n in NEEDS.items()):
                fewest[False] = min(moved, fewest.get(False, moved))
                if unlike >= NEEDS[Step.CHECK]:
                    fewest[True] = min(moved, fewest.get(True, moved))
    return fewest


def a_skill(luck):
    """Seven kinds, which is the fewest that can fill every step with no two checks alike."""
    kinds = {}
    for n, step in enumerate([Step.START, Step.PRACTISE, Step.APPLY, Step.FIX] + [Step.CHECK] * 3):
        written = Counter({step: luck.choice([1, 2, 2, 3])})
        if luck.random() < 0.3:
            written[luck.choice(list(Step))] += 1
        kinds[f"k{n}"] = written
    return kinds


def test_it_finds_a_way_whenever_there_is_one():
    luck, seen = random.Random(5), Counter()
    for _ in range(30):
        kinds = a_skill(luck)
        by = {move: by_hand(kinds, move=move) for move in (False, True)}
        for move, unlike in itertools.product((False, True), repeat=2):
            there_is = unlike in by[move]
            assert could_have_enough(kinds, move=move, unlike=unlike) == there_is, (kinds, move, unlike)
            seen[move, unlike, there_is] += 1
        way = propose(kinds)
        for move, unlike in ((False, True), (True, True), (True, False)):
            if unlike in by[move]:
                # The first of the three that can be done, with the fewest moved.
                assert sum(sum(w.values()) - w.get(way[k], 0) for k, w in kinds.items()) == by[move][unlike]
                placed = [
                    (way[k], k) for k, w in kinds.items() for s, n in w.items() for _ in range(n) if move or s == way[k]
                ]
                assert has_enough(placed, unlike=unlike)
                break
        else:
            assert set(way) <= set(kinds)
    # The test means something only if both answers come up, each way.
    assert len(seen) == 8 and min(seen.values()) > 1, seen


def test_checks_that_differ_come_before_leaving_questions_where_they_are():
    """Six alike would do for the checks if checks may be alike. Until the academic
    reviewer says that they may, others are moved in."""
    kinds = {
        "a": {Step.START: 2}, "b": {Step.PRACTISE: 3}, "c": {Step.APPLY: 1}, "d": {Step.FIX: 1},
        "six": {Step.CHECK: 6}, "e": {Step.PRACTISE: 2}, "f": {Step.PRACTISE: 2},
    }  # fmt: skip
    assert could_have_enough(kinds, move=False, unlike=False) and not could_have_enough(kinds, move=False, unlike=True)
    assert {k for k, step in propose(kinds).items() if step is Step.CHECK} == {"six", "e", "f"}


def test_what_was_written_for_a_step_is_used_there_first():
    """Moving one question to Apply would move fewer in all. But then no question
    written for Apply is left there, and the skill needs a yes it could do without."""
    kinds = {
        "a": {Step.START: 2}, "b": {Step.PRACTISE: 3}, "d": {Step.FIX: 1},
        "e": {Step.CHECK: 2}, "f": {Step.CHECK: 2}, "g": {Step.CHECK: 2},
        "mixed": {Step.APPLY: 1, Step.PRACTISE: 5}, "one": {Step.PRACTISE: 1},
    }  # fmt: skip
    assert could_have_enough(kinds, move=False, unlike=True)
    assert propose(kinds)["mixed"] is Step.APPLY


def test_no_question_has_no_step():
    assert propose({}) == {} and not could_have_enough({}, move=True, unlike=False) and not has_enough([], unlike=False)


@pytest.mark.parametrize("short", list(Step))
def test_each_step_is_counted_by_itself(short):
    """Never as one total."""
    placed = [(step, f"{step}{n}") for step, needed in NEEDS.items() for n in range(needed)]
    assert has_enough(placed, unlike=True)
    placed.remove(next(p for p in placed if p[0] is short))
    more = [(step, f"more{n}") for step in Step if step is not short for n in range(9)]
    assert not has_enough(placed + more, unlike=False)


def test_two_checks_may_or_may_not_share_a_kind():
    others = [(step, step) for step, needed in NEEDS.items() if step is not Step.CHECK for _ in range(needed)]
    one_kind = others + [(Step.CHECK, "same")] * 6
    assert has_enough(one_kind, unlike=False) and not has_enough(one_kind, unlike=True)
    three_kinds = others + [(Step.CHECK, k) for k in "aabbcc"]
    assert has_enough(three_kinds, unlike=True)


# --- wordings ---------------------------------------------------------------------


@pytest.mark.parametrize(
    ("stem", "label"),
    [
        ("Colours and flags — practice variation 13: Name it.", "Colours and flags — practice variation 13:"),
        ("Drill check 2: One is odd.", "Drill check 2:"),
        ("Garden plan parts 1: What is at the gate?", "Garden plan parts 1:"),
        # A clock time and a ratio are no labels.
        ("A bus leaves at 4:30 and comes at 5:10.", ""),
        ("At 6:15 it rains.", ""),
        ("Mix paint 2: 3.", "Mix paint 2:"),
        ("Say 9,406 in words.", ""),
        ("Add 2 and 3.", ""),
    ],
)
def test_an_authors_label_is_found(stem, label):
    assert label_of(stem) == label


def test_a_kind_is_the_same_question_with_new_numbers():
    assert kind_of("Add 2 and 3.") == kind_of("Drill check 4: Add 1,250 and 7.") == kind_of("add 2.5 and 1/2")
    assert kind_of("Add 2 and 3.") != kind_of("Take 2 from 3.")
    assert kind_of("Add 2 and 3 and 4.") != kind_of("Add 2 and 3.")


def test_the_same_question_twice():
    one = ask("A", "Fluency", "Drill 1: Add 2 and 3.", "5")
    assert says_again(one) == says_again(ask("B", "Mastery", "Drill 2: Add 2 and 3!", "5"))
    assert says_again(one) != says_again(ask("B", "Mastery", "Drill 2: Add 2 and 4.", "6"))
    assert says_again(one) != says_again(one | {"figure": '{"a": 1}'})
    # By the words of the right option, not by its letter.
    assert says_again(choice("A", "Fluency", "Most?", "1|2|3|4", "D")) == says_again(
        choice("B", "Fluency", "Most?", "4|3|2|1", "A")
    )
    assert says_again(choice("A", "Fluency", "Most?", "1|2|3|4", "D")) != says_again(
        choice("B", "Fluency", "Most?", "1|2|3|5", "D")
    )
    # A figure nobody can read is no reason to fall over. The loader leaves it out.
    assert says_again(one | {"figure": "{"})[2] == "{"


@pytest.mark.parametrize(
    ("stem", "answer", "found"),
    [
        ("Finish it: Every robin is a songbird.", "songbird", True),
        ("Every robin is a ___.", "songbird", False),
        ("Is a robin a songbird?", "songbird", False),
        ("Write longer or shorter for 5 cm.", "longer", False),
        ("Shop (1,1). Write where the shop is.", "(1,1)", False),
        ("Name the robins’ food.", "robin", False),
    ],
)
def test_an_answer_printed_in_its_question(stem, answer, found):
    assert answer_in_question(ask("A", "Fluency", stem, answer, "Text Entry")) is found


@pytest.mark.parametrize(
    ("hint", "answer", "found"),
    [
        ("The sun comes up in the east.", "East", True),
        ("One slice is 1/8 of it.", "1/8", True),
        ("Think of 1/80.", "1/8", False),
        ("Add the 2,350s.", "350", False),
        ("Look again.", "East", False),
        (None, "East", False),
        ("It has 5.", "5", False),
    ],
)
def test_an_answer_printed_in_its_hint(hint, answer, found):
    assert answer_in_hint(ask("A", "Fluency", "Which way?", answer, "Text Entry", hint=hint)) is found


@pytest.mark.parametrize(
    ("stem", "taken", "found"),
    [
        ("Simplify 3/9.", "1/3|3/9", True),
        ("Write 3/9 in simplest form.", "1/3", False),
        ("Write 3/9 another way.", "1/3|3/9", False),
        ("Simplify 3/9.", "1/3|3/0", False),
        ("Simplify 3/9.", None, False),
    ],
)
def test_simplest_form_asked_and_not_demanded(stem, taken, found):
    assert not_simplest(ask("A", "Fluency", stem, "1/3", "Text Entry", accepted_variants=taken)) is found


def test_nothing_changes_a_word():
    before = dict(QUESTION, stem="Drill 1: Add 2 and 3.", correct_answer="5", question_type="Numeric Entry")
    after = dict(before)
    for look in (says_again, answer_in_question, answer_in_hint, not_simplest):
        look(after)
    assert after == before
