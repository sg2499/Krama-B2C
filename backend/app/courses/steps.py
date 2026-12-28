"""Which step of the path each question may be used in, and when a skill has enough.

Each step has kinds of its own, so a check never looks like the practice before it.
This is a proposal made by a script, and it stays one until the academic reviewer
signs the chapter off.
"""

from collections import Counter
from collections.abc import Iterable, Mapping
from enum import StrEnum
from functools import lru_cache


class Step(StrEnum):
    START = "start"
    PRACTISE = "practise"
    APPLY = "apply"
    FIX = "fix"
    CHECK = "check"


# What Curriculum Studio calls the stage a question was written for.
STAGES = {
    "Diagnostic": Step.START,
    "Guided Practice": Step.PRACTISE,
    "Fluency": Step.PRACTISE,
    "Application": Step.APPLY,
    "Remediation": Step.FIX,
    "Mastery": Step.CHECK,
    "Reasoning": Step.CHECK,
    "Challenge": Step.CHECK,
    "Case Study": Step.CHECK,
}

# The questions one child may need in a skill. Six for checks: Check Alone, Check
# Again a week later, and a fresh check if one of them goes wrong. Two in each.
NEEDS = {Step.START: 2, Step.PRACTISE: 3, Step.APPLY: 1, Step.FIX: 1, Step.CHECK: 6}
IN_A_CHECK = 2
ALL_NEEDED = sum(NEEDS.values())

_STEPS = tuple(Step)
_FULL = tuple(NEEDS[step] for step in _STEPS)

# For one skill: each kind, and how many of its questions were written for each step.
Kinds = Mapping[str, Mapping[Step, int]]


def _adds(step: Step, questions: int, unlike: bool) -> int:
    """How far these questions of one kind fill a step. When no two checks may share
    a kind, more than two of one kind are no help: they all belong to one check."""
    return min(questions, IN_A_CHECK) if step is Step.CHECK and unlike else questions


def _shared_out(kinds: Kinds, *, move: bool, unlike: bool) -> tuple[bool, dict[str, Step]]:
    asked = tuple((kind, tuple(kinds[kind].get(step, 0) for step in _STEPS)) for kind in sorted(kinds))
    return _best_way(asked, move, unlike)


# One file is asked about three times over: for its report, its dry run and its load.
@lru_cache(maxsize=4096)
def _best_way(kinds: tuple[tuple[str, tuple[int, ...]], ...], move: bool, unlike: bool) -> tuple[bool, dict[str, Step]]:
    """The best way to give each kind to one step, and whether every step is full.

    Every way is tried, by adding one kind at a time and keeping, for each state of
    the five steps, the way that moves the fewest questions.
    """
    best: dict[tuple[int, ...], tuple[int, tuple]] = {(0,) * len(_STEPS): (0, ())}
    for kind, written in kinds:
        total = sum(written)
        after: dict[tuple[int, ...], tuple[int, tuple]] = {}
        for filled, (moved, way) in best.items():
            for i, step in enumerate(_STEPS):
                own = written[i]
                usable = total if move else own
                if not usable:
                    continue
                now = min(_FULL[i], filled[i] + _adds(step, usable, unlike))
                state = (*filled[:i], now, *filled[i + 1 :])
                cost = moved + total - own
                if state not in after or cost < after[state][0]:
                    after[state] = (cost, (way, kind, step))
        best = after
    state = max(best, key=lambda s: (sum(s), -best[s][0], s))
    way, shared = best[state][1], {}
    while way:
        way, kind, step = way
        shared[kind] = step
    return state == _FULL, shared


def propose(kinds: Kinds) -> dict[str, Step]:
    """The step of each kind. Questions stay where they were written for if the skill
    has enough that way, and are moved only when it hasn't."""
    if not kinds:
        return {}
    shared: dict[str, Step] = {}
    for move, unlike in ((False, True), (True, True), (True, False)):
        enough, shared = _shared_out(kinds, move=move, unlike=unlike)
        if enough:
            break
    return shared


def could_have_enough(kinds: Kinds, *, move: bool, unlike: bool) -> bool:
    return bool(kinds) and _shared_out(kinds, move=move, unlike=unlike)[0]


def has_enough(placed: Iterable[tuple[Step, str]], *, unlike: bool) -> bool:
    """For the questions a skill really has: one (step, kind) for each. `unlike`: no
    two checks may share a kind. Whether they may is the academic reviewer's to say,
    and until then a chapter goes by the stricter rule."""
    filled: Counter[Step] = Counter()
    for (step, _), questions in Counter(placed).items():
        filled[step] += _adds(step, questions, unlike)
    return all(filled[step] >= needed for step, needed in NEEDS.items())
