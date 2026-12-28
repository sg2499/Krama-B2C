"""Only a file the export wrote is read, and only a question that works by itself is used (M6, Q4, T11)."""

import copy
import gzip
import json
import zlib

import pytest

from app.courses import file as files
from app.courses.file import KEPT, LONGEST_FILE, FileIn, NotOurs, read
from app.marking import Question as Marked
from tests.a_course import GRID, changed, made_up, packed, question

COURSE = made_up()


def test_the_made_up_course_has_every_shape_of_the_real_one():
    """T9. The real one was counted on 26 December. No question of it is here."""
    qs = COURSE["questions"]
    assert {q["question_type"] for q in qs} == {
        "Numeric Entry", "Single Select", "Text Entry", "Ordering", "Multi Select",
    }  # fmt: skip
    assert {json.loads(q["figure"])["type"] for q in qs if q["figure"]} == {"grid", "shape", "row"}
    assert {q["unit_rule"] for q in qs} == {None, "NONE", "STATED"}
    assert any(";" in q["correct_answer"] for q in qs) and any("|" in (q["accepted_variants"] or "") for q in qs)
    assert {q["stage"] for q in qs} == set(files.STAGES)


def test_a_good_file_is_read_whole():
    got = read(packed(COURSE))
    assert got.course.name == "ICSE Class 3 Mathematics"  # U6: never CISCE.
    assert [q.code for q in got.questions] == [q["code"] for q in COURSE["questions"]] and len(got.questions) == 44
    assert all(q.approved and q.unusable is None for q in got.questions)
    assert all(
        q.content == {name: q_in[name] for name in KEPT}
        for q, q_in in zip(got.questions, COURSE["questions"], strict=True)
    )


def test_a_version_holds_all_the_marking_needs():
    assert set(Marked.__dataclass_fields__) <= set(KEPT)


def places(node, path=()):
    """Every place in the file where something is said, one of each kind."""
    if isinstance(node, dict):
        yield path
        for name, inside in node.items():
            yield from places(inside, (*path, name))
    elif isinstance(node, list) and node:
        yield from places(node[0], (*path, 0))


@pytest.mark.parametrize("path", list(places(COURSE)), ids=str)
def test_one_field_more_or_one_less_and_it_is_not_read(path):
    more, less = copy.deepcopy(COURSE), copy.deepcopy(COURSE)
    for course, change in ((more, lambda d: d.update(approved_by="somebody")), (less, lambda d: d.popitem())):
        here = course
        for step in path:
            here = here[step]
        change(here)
        with pytest.raises(NotOurs):
            read(packed(course))


@pytest.mark.parametrize(
    "what",
    [
        {"marks": "1"},
        {"marks": True},
        {"auto_gradable": "yes"},
        {"stem": None},
        {"stem": "x" * 4001},
        {"hint": "a\u0000b"},
        {"code": "Q 1"},
        {"code": "../1"},
        {"code": ""},
    ],
)
def test_one_wrong_value_and_it_is_not_read(what):
    with pytest.raises(NotOurs):
        read(packed(changed(COURSE, "CH01-S01-Q01", **what)))


def test_what_isnt_a_file_of_ours():
    good = packed(COURSE)
    twice = json.dumps(COURSE)[:-1] + ', "format": 1}'
    for bad in (
        b"",
        b"hello",
        json.dumps(COURSE).encode(),  # not packed
        good[:-20],
        good[:-4],  # Every word is there, and the end that proves it isn't.
        good + b"more",
        gzip.compress(b"\xff\xfe"),
        gzip.compress(b"[" * 100_000),
        packed([]),
        packed({**COURSE, "format": 2}),
        gzip.compress(twice.encode()),
    ):
        with pytest.raises(NotOurs):
            read(bad)


def test_a_small_file_that_unpacks_into_a_huge_one_is_stopped_early(monkeypatch):
    """A megabyte can hold a thousand of them."""
    grown = []
    real = zlib.decompressobj

    class Watched:
        def __init__(self, **how):
            self.inner = real(**how)

        def decompress(self, packed, most=0):
            got = self.inner.decompress(packed, most)
            grown.append(len(got))
            return got

        eof = property(lambda self: self.inner.eof)
        unused_data = property(lambda self: self.inner.unused_data)

    monkeypatch.setattr(files.zlib, "decompressobj", Watched)
    with pytest.raises(NotOurs):
        read(gzip.compress(b" " * (LONGEST_FILE * 3)))
    assert max(grown) <= LONGEST_FILE + 1


@pytest.mark.parametrize(
    ("ending", "what", "why"),
    [
        ("S01-Q01", {"needs_a_person": True}, "needs a person"),
        ("S01-Q01", {"auto_gradable": False}, "needs a person"),
        ("S01-Q01", {"question_type": "Constructed Response"}, "doesn’t know this kind"),
        ("S01-Q01", {"stage": "Warm Up"}, "stage"),
        ("S01-Q01", {"stage": None}, "stage"),
        ("S01-Q06", {"answer_unit": "furlong"}, "its unit"),
        ("S01-Q06", {"unit_rule": "SOMETIMES"}, "rule for units"),
        ("S01-Q01", {"stem": "  "}, "no wording"),
        ("S01-Q08", {"correct_answer": "x" * 201}, "longer than a child may send"),
        ("S01-Q01", {"correct_answer": ""}, "own answer"),
        ("S01-Q06", {"correct_answer": "7", "accepted_variants": None, "unit_rule": "REQUIRED"}, "own answer"),
        ("S01-Q03", {"option_b": "1"}, "options"),
        ("S01-Q03", {"option_a": None, "option_b": None, "option_c": " "}, "options"),
        ("S01-Q03", {"correct_answer": "D,A"}, "one of its options"),
        ("S01-Q03", {"correct_answer": "E"}, "one of its options"),
        ("S01-Q03", {"option_d": None}, "one of its options"),
        ("S01-Q07", {"figure": "{"}, "picture"),
        ("S01-Q07", {"figure": GRID.replace("grid", "graph")}, "picture"),
    ],
)
def test_a_question_that_cant_work_by_itself_is_named_with_the_reason(ending, what, why):
    got = {q.code: q for q in read(packed(changed(COURSE, f"CH01-{ending}", **what))).questions}
    bad = [q for q in got.values() if q.unusable]
    assert [q.code[-7:] for q in bad] == [ending] and why in bad[0].unusable


@pytest.mark.parametrize(
    ("what", "approved"),
    [
        ({"status": "APPROVED"}, True),
        ({"status": "PUBLISHED"}, True),
        ({"status": "DRAFT"}, False),
        ({"status": "SME_REVIEW"}, False),
        ({"status": "approved"}, False),
        ({"status": ""}, False),
        # Sent back since. The stamp of the old approval is still there (Q3).
        (
            {
                "sent_back_at": "2026-12-20T10:00:00Z",
                "approval": {"by": "a person", "route": "REVIEW", "at": "2026-12-01"},
            },
            False,
        ),
    ],
)
def test_only_the_status_says_that_it_is_approved(what, approved):
    got = read(packed(changed(COURSE, "CH01-S01-Q01", **what)))
    assert got.questions[0].approved is approved


def test_nothing_of_the_file_is_in_the_refusal():
    with pytest.raises(NotOurs) as no:
        read(packed(changed(COURSE, "CH01-S01-Q01", marks="a secret")))
    assert "secret" not in repr(no.value) + str(no.value) and no.value.__suppress_context__


def test_every_part_of_the_file_is_listed():
    assert set(FileIn.model_fields) == set(COURSE)
    assert question(COURSE, "CH01-S01-Q01").keys() == files.QuestionIn.model_fields.keys()
