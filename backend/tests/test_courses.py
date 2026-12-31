"""Loading a file, the way an Owner does it: send it, read the report, dry run, load."""

import copy
import json
import threading

import pytest
from sqlalchemy import event, func, select, text
from sqlalchemy.exc import ProgrammingError

from app.control_log import ControlLog
from app.courses import load as loading
from app.courses.file import read
from app.courses.tables import (
    Chapter,
    Course,
    Load,
    Placement,
    Question,
    QuestionVersion,
    Skill,
    SkillLink,
    Withdrawal,
)
from app.database import Base, SessionLocal, engine, owner_engine
from app.errors import Refused
from app.front_door import MAY_SEND_MORE
from app.limits import LIMITS, Limit
from app.staff import Role
from tests.a_course import ask, changed, made_up, packed, question
from tests.conftest import said

AT = "/api/control/courses"
GZIP = {"Content-Type": "application/gzip"}
COURSE = made_up()
TAKEN = "MADE-C3-CH01-S01-Q01"


@pytest.fixture(autouse=True)
def many(monkeypatch):
    monkeypatch.setitem(LIMITS, "question file", Limit(1000, 60))


def send(person, course):
    return person.browser.post(f"{AT}/file", content=packed(course), headers=GZIP)


def report(person, course):
    got = send(person, course)
    assert got.status_code == 200, got.text
    return got.json()


def lists(person, load, name):
    got = person.browser.get(f"{AT}/file/{load['id']}/lists/{name}")
    assert got.status_code == 200, got.text
    return got.json()


def load_it(person, course):
    waiting = report(person, course)
    tried = person.browser.post(f"{AT}/file/{waiting['id']}/dry-run")
    assert tried.status_code == 200 and tried.json()["state"] == "tried", tried.text
    loaded = person.browser.post(f"{AT}/file/{waiting['id']}/load")
    assert loaded.status_code == 200 and loaded.json()["state"] == "loaded", loaded.text
    return loaded.json()


def everything_here() -> dict[str, list]:
    """All the rows of a course, without the files."""
    tables = (Course, Chapter, Skill, SkillLink, Question, QuestionVersion, Placement, Withdrawal, ControlLog)
    with owner_engine.connect() as db:
        return {t.__tablename__: sorted(map(repr, db.execute(select(*t.__table__.c)).all())) for t in tables}


def words_in_use(ending: str) -> str | None:
    with SessionLocal() as db:
        found = db.scalar(
            select(QuestionVersion.content)
            .join(Question, Question.current_version_id == QuestionVersion.id)
            .where(Question.code.endswith(ending))
        )
        return found["stem"] if found else None


# --- the whole way ----------------------------------------------------------------


def test_from_the_file_to_the_page(owner):
    nothing = owner.browser.get(AT).json()
    assert nothing == {"courses": [], "waiting": None, "last": None, "needed": 13}
    before = everything_here()

    waiting = report(owner, COURSE)
    got = waiting["report"]
    assert waiting["course"] == "ICSE Class 3 Mathematics" and waiting["state"] == "read"
    assert (got["inFile"], got["usable"], got["new"], got["changed"], got["same"]) == (44, 44, 44, 0, 0)
    assert got["first"] and got["changes"] and got["stops"] == [] and got["skills"] == 4
    assert got["enough"] == {"asWritten": 1, "asWrittenAndAlike": 1, "moved": 2, "movedAndAlike": 3}
    assert everything_here() == before  # A report changes nothing.

    tried = owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run").json()
    assert tried["state"] == "tried" and tried["report"] == got
    assert everything_here() == before  # And neither does a dry run.

    loaded = owner.browser.post(f"{AT}/file/{waiting['id']}/load").json()
    assert loaded["state"] == "loaded" and loaded["loadedBy"] == "Nila"
    page = owner.browser.get(AT).json()
    assert page["waiting"] is None and page["last"]["id"] == waiting["id"]
    (course,) = page["courses"]
    assert course["name"] == "ICSE Class 3 Mathematics"
    assert [
        (c["title"], c["questions"], c["skills"], c["enough"], c["enoughAsWritten"]) for c in course["chapters"]
    ] == [
        ("Made-Up Chapter 1", 26, 2, 2, 1),
        ("Made-Up Chapter 2", 18, 2, 0, 0),
    ]
    line = owner.browser.get("/api/control/history").json()["lines"][0]
    assert (line["who"], line["what"]) == ("Nila", "Questions Loaded")
    assert line["about"] == f"ICSE Class 3 Mathematics, file {loaded['file']}"
    assert (line["before"], line["after"]) == (
        "0 questions in use",
        "44 questions in use: 44 new, 0 changed, 0 taken back",
    )
    with SessionLocal() as db:
        kept = db.scalars(select(QuestionVersion).join(Question, Question.id == QuestionVersion.question_id)).all()
        assert len(kept) == 44 and {v.number for v in kept} == {1}
        assert db.scalar(select(func.count()).select_from(SkillLink)) == 1
        assert db.scalar(select(Load.packed)) is None  # The file itself isn't kept.


def test_no_label_of_the_studio_reaches_a_page(owner):
    """The real edition is called "backfilled ... rename freely"."""
    load_it(owner, COURSE)
    assert "never shown" not in owner.browser.get(AT).text


def test_the_same_file_twice_changes_nothing(owner):
    load_it(owner, COURSE)
    before = everything_here()
    again = report(owner, COURSE)
    assert (again["report"]["changes"], again["report"]["same"], again["report"]["new"]) == (False, 44, 0)
    for step in ("dry-run", "load"):
        got = owner.browser.post(f"{AT}/file/{again['id']}/{step}")
        said(got, 409, "FILE_NOTHING_NEW" if step == "dry-run" else "FILE_NOT_TRIED")
    assert everything_here() == before


def test_the_same_file_gives_the_same_steps_every_time(owner):
    """And in any order: a report that changed by itself could never be loaded."""
    load_it(owner, COURSE)
    turned = copy.deepcopy(COURSE)
    turned["questions"].reverse()
    assert report(owner, turned)["report"]["placesMoved"] == 0


# --- what a new file changes ------------------------------------------------------


def test_a_changed_question_is_a_new_version_and_the_old_words_stay(owner):
    load_it(owner, COURSE)
    new = changed(COURSE, "CH01-S01-Q01", stem="Add 2 and 3 again.", hint="Count on.")
    load = load_it(owner, new)
    assert lists(owner, load, "changed") == [["MADE-C3-CH01-S01-Q01", "Wording, Hint"]]
    with SessionLocal() as db:
        kept = db.scalars(
            select(QuestionVersion)
            .join(Question, Question.id == QuestionVersion.question_id)
            .where(Question.code.endswith("CH01-S01-Q01"))
            .order_by(QuestionVersion.number)
        ).all()
        assert [(v.number, v.content["stem"]) for v in kept] == [(1, "Add 2 and 3."), (2, "Add 2 and 3 again.")]
    assert words_in_use("CH01-S01-Q01") == "Add 2 and 3 again."
    # And back again: the first words, as a third version. A version is never used twice.
    load_it(owner, COURSE)
    assert words_in_use("CH01-S01-Q01") == "Add 2 and 3."


@pytest.mark.parametrize("sql", ["update question_versions set number = 9", "delete from question_versions"])
def test_the_database_itself_keeps_a_version_as_it_is(owner, db, sql):
    load_it(owner, COURSE)
    with pytest.raises(ProgrammingError, match="permission denied"):
        db.execute(text(sql))


@pytest.mark.parametrize(
    ("what", "said_so"),
    [
        ({"unit_rule": "NONE"}, "Unit"),
        ({"accepted_variants": "5|five"}, "Other Right Answers"),
        ({"explanation": "New."}, "Working"),
        ({"marks": 2}, "Marks"),
        ({"response_format": "Short text"}, "Marking"),
    ],
)
def test_whatever_a_child_sees_or_the_marking_uses_makes_a_version(owner, what, said_so):
    load_it(owner, COURSE)
    got = report(owner, changed(COURSE, "CH01-S01-Q01", **what))
    assert lists(owner, got, "changed") == [["MADE-C3-CH01-S01-Q01", said_so]]


def test_a_new_stage_moves_a_question_and_changes_no_word(owner):
    load_it(owner, COURSE)
    load = load_it(owner, changed(COURSE, "CH01-S01-Q12", stage="Fluency"))
    assert (load["report"]["changed"], load["report"]["placesMoved"]) == (0, 1)
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(QuestionVersion)) == 44


def test_what_nobody_sees_makes_none(owner):
    load_it(owner, COURSE)
    got = report(owner, changed(COURSE, "CH01-S01-Q01", difficulty=4, competency="Other", misconception_tag="New"))
    assert not got["report"]["changes"]


def test_a_question_that_moves_to_another_skill_keeps_its_words(owner):
    load_it(owner, COURSE)
    load = load_it(owner, changed(COURSE, "CH01-S01-Q12", skill="S02"))
    assert lists(owner, load, "changed") == [["MADE-C3-CH01-S01-Q12", "Skill, from S01 to S02"]]
    with SessionLocal() as db:
        skill, versions = db.execute(
            select(Skill.code, func.count(QuestionVersion.id))
            .join(Question, Question.skill_id == Skill.id)
            .join(QuestionVersion, QuestionVersion.question_id == Question.id)
            .where(Question.code.endswith("CH01-S01-Q12"))
            .group_by(Skill.code)
        ).one()
        assert (skill, versions) == ("S02", 1)


@pytest.mark.parametrize(
    "what", [{"status": "DRAFT"}, {"status": "SME_REVIEW"}, {"sent_back_at": "2026-12-20T10:00:00Z"}]
)
def test_a_question_sent_back_is_taken_back_at_once_and_no_file_brings_it_back(owner, what):
    load_it(owner, COURSE)
    load = load_it(owner, changed(COURSE, "CH01-S01-Q01", **what))
    assert load["report"]["takenBack"] == 1 and words_in_use("CH01-S01-Q01") is None
    with SessionLocal() as db:
        (back,) = db.scalars(select(Withdrawal)).all()
        assert back.source == "Curriculum Studio" and back.back_at is None
    # Approved again there, with new words. Here it waits for the academic reviewer.
    again = load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 3 and 2."))
    assert [code for code, _ in lists(owner, again, "still taken back")] == ["MADE-C3-CH01-S01-Q01"]
    assert again["report"]["enough"]["asWritten"] == 0  # It fills no step while it is taken back.
    with SessionLocal() as db:
        (still,) = db.scalars(select(Withdrawal)).all()
        assert still.back_at is None
    chapter = owner.browser.get(AT).json()["courses"][0]["chapters"][0]
    assert (chapter["takenBack"], chapter["enoughAsWritten"]) == (1, 0)
    # And one that is sent back a second time is taken back once.
    load_it(owner, changed(COURSE, "CH01-S01-Q01", **what))
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Withdrawal)) == 1


def test_an_unapproved_question_never_gets_in(owner):
    draft = changed(COURSE, "CH01-S01-Q01", status="DRAFT")
    load = load_it(owner, draft)
    assert load["report"]["notApproved"] == 1 and load["report"]["usable"] == 43
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Question)) == 43
        assert not db.scalar(select(Question.id).where(Question.code.endswith("CH01-S01-Q01")))


def test_a_question_that_cant_be_used_is_named_and_the_rest_are_loaded(owner):
    load = load_it(owner, changed(COURSE, "CH01-S01-Q01", needs_a_person=True))
    assert lists(owner, load, "left out") == [["MADE-C3-CH01-S01-Q01", "It needs a person to mark it"]]
    assert load["report"]["usable"] == 43


def test_one_that_becomes_useless_leaves_the_next_set_and_keeps_its_old_words(owner):
    load_it(owner, COURSE)
    load = load_it(owner, changed(COURSE, "CH01-S01-Q01", correct_answer=""))
    assert "Its older words stay" in lists(owner, load, "left out")[0][1] and load["report"]["outOfUse"] == 1
    assert words_in_use("CH01-S01-Q01") is None
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(QuestionVersion)) == 44
        assert not db.scalar(select(Withdrawal.id))  # Nobody took it back.


def test_a_question_gone_from_the_file_is_never_deleted_and_can_come_again(owner):
    load_it(owner, COURSE)
    fewer = copy.deepcopy(COURSE)
    fewer["questions"].remove(question(fewer, "CH01-S01-Q01"))
    load = load_it(owner, fewer)
    assert [code for code, _ in lists(owner, load, "gone")] == ["MADE-C3-CH01-S01-Q01"]
    assert words_in_use("CH01-S01-Q01") is None
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(QuestionVersion)) == 44
    load = load_it(owner, COURSE)
    assert [code for code, _ in lists(owner, load, "in use again")] == ["MADE-C3-CH01-S01-Q01"]
    assert words_in_use("CH01-S01-Q01") == "Add 2 and 3."


def test_another_course_is_not_touched(owner):
    """Its questions are not in this file. That doesn't mean they are gone."""
    load_it(owner, COURSE)
    before = owner.browser.get(AT).json()["courses"][0]
    load = load_it(owner, made_up("4"))
    assert "gone" not in load["report"]["lists"] and load["report"]["first"]
    courses = owner.browser.get(AT).json()["courses"]
    assert [c["name"] for c in courses] == ["ICSE Class 3 Mathematics", "ICSE Class 4 Mathematics"]
    assert courses[0] == before


def test_titles_change_in_place_and_nothing_is_taken_out(owner):
    load_it(owner, COURSE)
    new = copy.deepcopy(COURSE)
    new["chapters"][0]["title"] = "A Better Name"
    del new["chapters"][1]
    new["questions"] = [q for q in new["questions"] if q["chapter"] == "CH01"]
    new["links"] = []
    load = load_it(owner, new)
    found = dict(lists(owner, load, "names"))
    assert found["CH01"] == "1. Made-Up Chapter 1 becomes 1. A Better Name"
    assert "It stays here" in found["CH02"] and "It stays here" in found["CH02 S01"] and "1 links" in found["Links"]
    assert [c["title"] for c in owner.browser.get(AT).json()["courses"][0]["chapters"]] == [
        "A Better Name",
        "Made-Up Chapter 2",
    ]


def test_a_change_of_links_alone_is_a_change(owner):
    load_it(owner, COURSE)
    assert load_it(owner, {**COURSE, "links": []})["report"]["changes"]
    with SessionLocal() as db:
        assert not db.scalar(select(SkillLink.skill_id))


# --- what a person is told to look at ---------------------------------------------


def test_the_report_names_what_a_person_should_look_at(owner):
    c = "MADE-C3-CH02-S02"
    odd = copy.deepcopy(COURSE)
    more = [
        ask(f"{c}-Q11", "Fluency", "Drill 4: Add 2 and 3.", "5"),
        ask(f"{c}-Q12", "Fluency", "Finish it: Every robin is a songbird.", "songbird", "Text Entry"),
        ask(f"{c}-Q13", "Fluency", "Which way is it?", "East", "Text Entry", hint="The sun comes up in the east."),
        ask(f"{c}-Q14", "Fluency", "Simplify 3/9.", "1/3", "Text Entry", accepted_variants="1/3|3/9"),
        ask(f"{c}-Q15", "Fluency", "Count the dots.", "12", media_required="Draw 12 dots"),
        ask(f"{c}-Q16", "Fluency", "Count to 90.", "90", is_repeat=True, repeat_of=f"{c}-Q15"),
        ask(f"{c}-Q19", "Fluency", "Count to 95.", "95", is_repeat=True),  # Of one that isn't in the file.
        ask(f"{c}-Q17", "Fluency", "Add 60 and 1.", "61", status="DRAFT"),
        ask(f"{c}-Q18", "Fluency", "Drill 9: Add 60 and 1.", "61"),
    ]
    odd["questions"] += [{**q, "chapter": "CH02", "skill": "S02"} for q in more]
    got = report(owner, odd)
    found = {name: [code[-3:] for code, _ in lists(owner, got, name)] for name in got["report"]["lists"]}
    assert found == {
        "label": ["Q11", "Q18"],
        "repeat": ["Q11", "Q16"],
        "answer in question": ["Q12"],
        "answer in hint": ["Q13"],
        "not simplest": ["Q14"],
        "no picture": ["Q15"],
        "same as one sent back": ["Q18"],
    }
    assert lists(owner, got, "repeat")[0][1] == "Asks the same as MADE-C3-CH02-S02-Q01"


def test_a_repeat_fills_no_step(owner):
    same = copy.deepcopy(COURSE)
    twin = {**question(same, "CH01-S01-Q12"), "stem": "Double 8.", "correct_answer": "16"}
    question(same, "CH01-S01-Q12").update(twin)  # Q12 now asks what Q13 asks.
    load = load_it(owner, same)
    assert load["report"]["enough"]["asWritten"] == 0
    assert owner.browser.get(AT).json()["courses"][0]["chapters"][0]["enoughAsWritten"] == 0
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Placement).where(Placement.repeat_of_id.is_not(None))) == 1


def test_somebody_in_the_studio_may_know_a_repeat_better(owner):
    """And one of them is always left, however they were marked."""
    c = "MADE-C3-CH01-S01"
    marked = copy.deepcopy(COURSE)
    for this, that in (
        ("Q12", "Q13"),
        ("Q13", "Q12"),
        ("Q01", "Q02"),
        ("Q02", "Q08"),
        ("Q08", "Q08"),
        ("Q03", "NOWHERE"),
    ):
        question(marked, f"CH01-S01-{this}").update(is_repeat=True, repeat_of=f"{c}-{that}")
    load = load_it(owner, marked)
    assert lists(owner, load, "repeat") == [
        [f"{c}-Q01", f"Asks the same as {c}-Q02"],
        [f"{c}-Q12", f"Asks the same as {c}-Q13"],
    ]


def test_the_same_questions_in_another_order_are_the_same(owner):
    """Which of two is the repeat doesn't depend on which one is read first."""
    same = copy.deepcopy(COURSE)
    question(same, "CH01-S01-Q12").update(stem="Double 8.", correct_answer="16")
    load_it(owner, same)
    same["questions"].reverse()
    assert not report(owner, same)["report"]["changes"]


def test_the_twin_of_one_that_was_taken_back_does_not_take_its_place(owner):
    """What was wrong with the one is wrong with the other."""
    same = copy.deepcopy(COURSE)
    question(same, "CH01-S01-Q13").update(stem="Double 6.", correct_answer="12")
    load_it(owner, same)
    q12 = {"status": "DRAFT"}
    load_it(owner, changed(same, "CH01-S01-Q12", **q12))
    load = load_it(owner, same)
    assert lists(owner, load, "repeat") == [["MADE-C3-CH01-S01-Q13", "Asks the same as MADE-C3-CH01-S01-Q12"]]


# --- the whole file is refused ----------------------------------------------------


def with_question(course, **what):
    other = copy.deepcopy(course)
    other["questions"].append({**other["questions"][0], **what})
    return other


def without_a_skill(course):
    other = copy.deepcopy(course)
    other["chapters"][1]["skills"].pop()
    return other


@pytest.mark.parametrize(
    ("course", "why"),
    [
        (with_question(COURSE), "is in it 2 times"),
        (with_question(COURSE, code="NEW-1", skill="S09"), "is in a skill that isn’t in the file"),
        (without_a_skill(COURSE), "is in a skill that isn’t in the file"),
        ({**COURSE, "chapters": COURSE["chapters"] + COURSE["chapters"][:1]}, "Chapter CH01 is in it 2 times"),
        ({**COURSE, "questions": []}, "no question at all"),
        ({**COURSE, "links": [{**COURSE["links"][0], "rests_on_skill": "S09"}]}, "leads nowhere"),
        ({**COURSE, "links": [{**COURSE["links"][0], "rests_on_chapter": "CH02", "rests_on_skill": "S01"}]}, "nowhere"),
        ({**COURSE, "course": {**COURSE["course"], "board": "STATE"}}, "isn’t one we know"),
    ],
)
def test_a_file_that_cant_be_right_is_not_loaded(owner, course, why):
    got = report(owner, course)
    assert why in " ".join(got["report"]["stops"])
    for step in ("dry-run", "load"):
        code = "FILE_STOPPED" if step == "dry-run" else "FILE_NOT_TRIED"
        said(owner.browser.post(f"{AT}/file/{got['id']}/{step}"), 409, code)
    with SessionLocal() as db:
        assert not db.scalar(select(Question.id))


def test_a_code_that_belongs_to_another_chapter_or_course_stops_the_file(owner):
    load_it(owner, COURSE)
    moved = changed(COURSE, "CH01-S01-Q01", chapter="CH02")
    assert "belongs to CH01 here" in report(owner, moved)["report"]["stops"][0]
    theirs = made_up("4")
    theirs["questions"][0]["code"] = COURSE["questions"][0]["code"]
    assert "belongs to another course" in report(owner, theirs)["report"]["stops"][0]


def test_many_faults_are_counted_not_poured_out(owner):
    stops = report(owner, {**COURSE, "chapters": COURSE["chapters"][:1], "links": []})["report"]["stops"]
    assert len(stops) == 11 and stops[-1] == "And 8 more like these."


def test_a_refused_file_leaves_nothing_behind(owner):
    said(owner.browser.post(f"{AT}/file", content=b"hello", headers=GZIP), 400, "FILE_NOT_OURS")
    assert owner.browser.get(AT).json()["waiting"] is None


# --- all of it or none of it ------------------------------------------------------


def test_a_load_that_fails_at_any_step_leaves_nothing(owner, monkeypatch):
    """The connection is broken before each change to the database, one after another."""
    load_it(owner, COURSE)
    new = changed(changed(COURSE, "CH01-S01-Q01", stem="New words."), "CH01-S01-Q02", status="DRAFT")
    new["questions"].append(
        {**question(COURSE, "CH01-S01-Q12"), "code": "MADE-C3-NEW", "stem": "Double 9.", "correct_answer": "18"}
    )
    new["chapters"][0]["title"] = "Another"
    waiting = report(owner, new)
    assert owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run").status_code == 200
    before = everything_here()
    seen, stop_at = 0, None

    def breaks(conn, cursor, statement, *_):
        nonlocal seen
        if statement.split(None, 1)[0].upper() in ("INSERT", "UPDATE", "DELETE") and "staff_sessions" not in statement:
            seen += 1
            if seen == stop_at:
                raise RuntimeError("the power went")

    event.listen(engine, "before_cursor_execute", breaks)
    try:
        stop_at, failed = 1, 0
        while True:
            seen = 0
            got = owner.browser.post(f"{AT}/file/{waiting['id']}/load")
            if got.status_code == 200:
                break
            said(got, 500, "BROKEN")
            assert everything_here() == before, stop_at
            stop_at, failed = stop_at + 1, failed + 1
    finally:
        event.remove(engine, "before_cursor_execute", breaks)
    assert failed >= 9
    assert words_in_use("CH01-S01-Q01") == "New words."


def test_what_came_out_is_counted_before_it_is_kept(owner, monkeypatch):
    waiting = report(owner, COURSE)
    real = loading._write

    def loses_one(db, changes, who):
        course = real(db, changes, who)
        db.execute(text("update questions set current_version_id = null where code like '%CH01-S01-Q01'"))
        return course

    monkeypatch.setattr(loading, "_write", loses_one)
    before = everything_here()
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run"), 500, "FILE_UNDONE")
    assert everything_here() == before and owner.browser.get(AT).json()["waiting"]["state"] == "read"


def test_the_load_needs_the_dry_run(owner):
    waiting = report(owner, COURSE)
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/load"), 409, "FILE_NOT_TRIED")
    with SessionLocal() as db:
        assert not db.scalar(select(Question.id))


def test_a_report_that_is_no_longer_true_is_not_acted_on(owner):
    """Something was taken back between the report and the load."""
    load_it(owner, COURSE)
    waiting = report(owner, changed(COURSE, "CH01-S01-Q02", stem="Add 4 to 3."))
    assert owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run").status_code == 200
    taken = owner.browser.post(f"/api/control/courses/questions/{TAKEN}/take-back", json={"why": "Wrong picture."})
    assert taken.status_code == 204, taken.text
    before = everything_here()
    for step in ("dry-run", "load"):
        said(owner.browser.post(f"{AT}/file/{waiting['id']}/{step}"), 409, "FILE_OLD_REPORT")
    assert everything_here() == before


def test_two_loads_at_once_are_one(owner):
    waiting = report(owner, COURSE)
    assert owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run").status_code == 200
    got = []
    threads = [
        threading.Thread(target=lambda: got.append(owner.browser.post(f"{AT}/file/{waiting['id']}/load")))
        for _ in range(2)
    ]
    [t.start() for t in threads], [t.join() for t in threads]
    assert sorted(r.status_code for r in got) == [200, 409]
    said(next(r for r in got if r.status_code == 409), 409, "FILE_LOADED")
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(QuestionVersion)) == 44


def test_a_second_server_could_not_load_it_twice(owner, db):
    """One process looks before it reads the file. Two would both have looked."""
    load = load_it(owner, COURSE)
    with pytest.raises(Refused) as no:
        loading._put_in(db, load["id"], read(packed(COURSE)), "Nila")
    assert no.value.code == "FILE_LOADED"


def test_every_change_to_a_course_waits_for_the_one_before(owner, db):
    waiting = report(owner, COURSE)
    loading.hold_courses(db)
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/drop"), 503, "BUSY")
    db.rollback()
    assert owner.browser.post(f"{AT}/file/{waiting['id']}/drop").status_code == 204


def test_one_file_waits_at_a_time(owner):
    first = report(owner, COURSE)
    second = report(owner, made_up("4"))
    said(owner.browser.post(f"{AT}/file/{first['id']}/dry-run"), 404, "FILE_GONE")
    said(owner.browser.get(f"{AT}/file/{first['id']}/lists/label"), 404, "FILE_GONE")
    assert owner.browser.get(AT).json()["waiting"]["id"] == second["id"]
    assert owner.browser.post(f"{AT}/file/{second['id']}/drop").status_code == 204
    assert owner.browser.get(AT).json()["waiting"] is None
    said(owner.browser.post(f"{AT}/file/{second['id']}/drop"), 404, "FILE_GONE")


def test_a_loaded_file_cant_be_put_away(owner):
    load = load_it(owner, COURSE)
    said(owner.browser.post(f"{AT}/file/{load['id']}/drop"), 404, "FILE_GONE")
    said(owner.browser.post(f"{AT}/file/{load['id']}/dry-run"), 409, "FILE_LOADED")
    assert owner.browser.get(AT).json()["last"]["id"] == load["id"]


def test_a_second_file_waits_its_turn_and_then_gives_up(owner, monkeypatch):
    real = loading._reading
    held = threading.Lock()
    held.acquire()

    class Short:
        acquire = staticmethod(lambda timeout: held.acquire(timeout=0.05))
        release = staticmethod(held.release)

    monkeypatch.setattr(loading, "_reading", Short)
    said(send(owner, COURSE), 503, "FILE_BUSY")
    monkeypatch.setattr(loading, "_reading", real)
    assert send(owner, COURSE).status_code == 200


# --- the door ---------------------------------------------------------------------


def test_only_the_file_may_be_long(owner):
    path, (most, _) = next(iter(MAY_SEND_MORE.items()))
    assert path == ("POST", f"{AT}/file") and most == 4 * 1024 * 1024
    said(owner.browser.post(f"{AT}/file", content=b"x" * (most + 1), headers=GZIP), 413, "TOO_BIG")
    said(owner.browser.post(f"{AT}/file", content=b"x" * 70_000, headers=GZIP), 400, "FILE_NOT_OURS")
    said(owner.browser.post(f"{AT}/file/1/drop", content=b"x" * 70_000), 413, "TOO_BIG")


def test_files_are_counted_before_they_are_taken_in(owner, monkeypatch):
    monkeypatch.setitem(LIMITS, "question file", Limit(2, 60))
    stranger = owner.another("203.0.113.99")
    taken = []

    def pieces():
        for _ in range(3):
            taken.append(1)
            yield b"x" * 1000

    for _ in range(2):
        said(stranger.post(f"{AT}/file", content=pieces(), headers=GZIP), 401, "SIGNED_OUT")
    taken.clear()
    said(stranger.post(f"{AT}/file", content=pieces(), headers=GZIP), 429, "TOO_FAST")
    # The client reads its own pieces. What counts is that the owner is not held up.
    assert send(owner, COURSE).status_code == 200


def test_an_academic_reviewer_sees_it_and_changes_nothing(owner, add_person):
    load = load_it(owner, changed(COURSE, "CH01-S01-Q01", needs_a_person=True))
    reviewer = add_person("ravi", Role.ACADEMIC_REVIEWER)
    reviewer.set_up()
    assert reviewer.browser.get(AT).json()["last"]["id"] == load["id"]
    assert len(lists(reviewer, load, "left out")) == 1
    said(send(reviewer, COURSE), 403, "NOT_YOURS")


def test_a_list_that_isnt_there(owner):
    load = report(owner, COURSE)
    said(owner.browser.get(f"{AT}/file/{load['id']}/lists/nothing"), 404, "NOT_FOUND")
    said(owner.browser.get(f"{AT}/file/999999/lists/label"), 404, "FILE_GONE")
    said(owner.browser.get(f"{AT}/file/99999999999/lists/label"), 422, "NOT_READ")


def test_the_page_asks_the_database_the_same_few_things_however_much_there_is(owner):
    """R2."""

    def asked() -> int:
        count = 0

        def one(*_):
            nonlocal count
            count += 1

        event.listen(engine, "before_cursor_execute", one)
        assert owner.browser.get(AT).status_code == 200
        event.remove(engine, "before_cursor_execute", one)
        return count

    load_it(owner, {**COURSE, "chapters": COURSE["chapters"], "questions": COURSE["questions"][:3]})
    few = asked()
    load_it(owner, COURSE)
    assert asked() == few


def test_no_word_of_a_question_is_ever_in_the_log(owner, caplog, monkeypatch):
    """Not a child's, but they are ours: the log is read on another company's page."""
    secret = changed(COURSE, "CH01-S01-Q01", stem="Zebracorn plus 3.")
    monkeypatch.setattr(loading, "_look_again", lambda *_: 1 / 0)
    waiting = report(owner, secret)
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run"), 500, "BROKEN")
    monkeypatch.setattr(loading, "_look_again", lambda db, *_: db.execute(text("insert into skills values (1)")))
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run"), 500, "BROKEN")
    assert "Zebracorn" not in caplog.text and caplog.text


def test_these_tables_hold_nobody(owner):
    """Names of Krama's own people, and no other person."""
    columns = {
        f"{t.name}.{c.name}"
        for t in Base.metadata.sorted_tables
        if t.name
        in (
            "courses",
            "chapters",
            "skills",
            "questions",
            "question_versions",
            "placements",
            "withdrawals",
            "loads",
            "skill_reads",
            "sign_offs",
            "sign_off_items",
        )
        for c in t.columns
        if c.name.endswith("_by") or "name" in c.name or "staff" in c.name or "who" in c.name
    }
    people = {"loads.read_by", "loads.loaded_by", "chapters.opened_by", "withdrawals.taken_by", "withdrawals.back_by"}
    signers = {f"{table}.{name}" for table in ("skill_reads", "sign_offs") for name in ("staff_id", "who")}
    assert columns == {"courses.name"} | people | signers
    assert json.dumps(COURSE)
