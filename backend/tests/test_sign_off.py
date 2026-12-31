"""From a loaded file to what a child may be given, the way the people at Krama do it:
load, read each skill, sign off, open (T10). Nothing here sets a state by hand."""

import copy
import threading

import pytest
from sqlalchemy import event, func, select, text
from sqlalchemy.exc import IntegrityError, ProgrammingError

from app.control_log import ControlLog
from app.courses import load as loading
from app.courses.given import may_be_given
from app.courses.steps import Step
from app.courses.tables import Chapter, Question, QuestionVersion, SignOff, SignOffItem, Skill, SkillRead, Withdrawal
from app.database import SessionLocal, engine
from app.limits import LIMITS, Limit
from app.marking import COMMIT
from app.staff import Role
from tests.a_course import ask, changed, full, made_up
from tests.conftest import said
from tests.test_courses import AT, load_it, report

COURSE = made_up()
WHY = "Her answer was wrong."
Q = "MADE-C3-CH01-S01-Q"


@pytest.fixture(autouse=True)
def many(monkeypatch):
    for name in ("question file", "course change", "everything"):
        monkeypatch.setitem(LIMITS, name, Limit(10_000, 60))


@pytest.fixture
def reviewer(add_person):
    person = add_person("ravi", Role.ACADEMIC_REVIEWER)
    person.set_up()
    return person


def id_of(code: str, course: str = "ICSE Class 3 Mathematics") -> int:
    from app.courses.tables import Course

    with SessionLocal() as db:
        return db.scalar(select(Chapter.id).join(Course).where(Chapter.code == code, Course.name == course))


def page(person, code="CH01"):
    got = person.browser.get(f"{AT}/chapters/{id_of(code)}")
    assert got.status_code == 200, got.text
    return got.json()


def skill(person, name="S01", code="CH01"):
    """The questions of one skill, as they stand on the page."""
    this = next(s for s in page(person, code)["skills"] if s["title"].startswith(f"Skill {name}"))
    got = person.browser.get(f"{AT}/chapters/{id_of(code)}/skills/{this['id']}")
    assert got.status_code == 200, got.text
    return this["id"], got.json()


def post(person, where, **sent):
    return person.browser.post(f"{AT}/{where}", json=sent)


def done(answer):
    assert answer.status_code == 204, answer.text


def read(person, code="CH01", only=None):
    for s in page(person, code)["skills"]:
        if s["isRead"] or not s["questions"] or (only and not s["title"].startswith(f"Skill {only}")):
            continue
        its = person.browser.get(f"{AT}/chapters/{id_of(code)}/skills/{s['id']}").json()
        assert "mark" in its, its
        done(post(person, f"chapters/{id_of(code)}/skills/{s['id']}/read", seen=its["mark"]))


def sign(person, code="CH01"):
    return post(person, f"chapters/{id_of(code)}/sign-off", seen=page(person, code)["mark"])


def open_it(person, code="CH01", why="All three are there."):
    seen = page(person, code)["signedOff"]
    return post(person, f"chapters/{id_of(code)}/open", seen=seen["id"] if seen else 1, why=why)


def close(person, code="CH01", why="We found a fault."):
    return post(person, f"chapters/{id_of(code)}/close", why=why)


def take(person, code, why=WHY):
    return post(person, f"questions/{code}/take-back", why=why)


def bring(person, code, version=None, why="Put right and read."):
    return post(person, f"questions/{code}/bring-back", seen=version or version_now(code), why=why)


def version_now(code: str) -> int:
    with SessionLocal() as db:
        return db.scalar(select(Question.current_version_id).where(Question.code == code))


def given(name="S01", code="CH01") -> dict[str, dict[str, str]]:
    """What a child may be given in a skill, asked step by step: code and wording."""
    with SessionLocal() as db:
        this = db.scalar(select(Skill.id).where(Skill.chapter_id == id_of(code), Skill.code == name))
        found = {}
        for step in Step:
            rows = db.execute(may_be_given(skill=this, step=step)).all()
            assert {(r.skill_id, r.step) for r in rows} <= {(this, step)}
            for r in rows:
                q = db.get(QuestionVersion, r.version_id)
                found.setdefault(step, {})[db.get(Question, r.question_id).code] = q.content["stem"]
        return found


def every(name="S01", code="CH01") -> dict[str, str]:
    return {c: stem for its in given(name, code).values() for c, stem in its.items()}


def on_children(person, course=COURSE, code="CH01"):
    """Loaded, read, signed off and open."""
    load_it(person, course)
    read(person, code)
    done(sign(person, code))
    done(open_it(person, code))


def lines(*what):
    with SessionLocal() as db:
        found = db.scalars(select(ControlLog).order_by(ControlLog.id)).all()
        return [e for e in found if not what or e.what in what]


# --- the whole way ----------------------------------------------------------------


def test_from_a_loaded_file_to_a_child(owner, reviewer):
    load_it(owner, COURSE)
    assert every() == {}
    fresh = page(reviewer)
    assert (fresh["questions"], fresh["signedOff"], fresh["openedAt"]) == (26, None, None)
    assert [(s["questions"], s["isRead"], s["enough"], s["enoughSigned"], s["given"]) for s in fresh["skills"]] == [
        (13, False, True, False, 0),
        (13, False, True, False, 0),
    ]
    read(reviewer)
    assert every() == {} and [s["readBy"] for s in page(reviewer)["skills"]] == ["Ravi", "Ravi"]
    done(sign(reviewer))
    assert every() == {}  # Signed off isn't open.
    signed = page(owner)["signedOff"]
    assert (signed["who"], signed["roles"], signed["questions"], signed["isThis"]) == (
        "Ravi",
        "Academic Reviewer",
        26,
        True,
    )
    done(open_it(owner))
    got = given()
    assert {step: len(its) for step, its in got.items()} == {
        "start": 2,
        "practise": 3,
        "apply": 1,
        "fix": 1,
        "check": 6,
    }
    assert got["start"] == {f"{Q}01": "Add 2 and 3.", f"{Q}02": "Add 4 and 3."}
    now = page(owner)
    assert now["openedBy"] == "Nila" and now["openedAt"]
    # What the page says can be given is what is given.
    assert [s["given"] for s in now["skills"]] == [len(every("S01")), len(every("S02"))] == [13, 13]
    # The chapter that wasn't signed off gives nothing.
    assert every(code="CH02") == {}

    said_so = [(e.who, e.roles, e.what, e.about, e.before, e.after, e.reason) for e in lines()][-2:]
    about = "1. Made-Up Chapter 1, ICSE Class 3 Mathematics"
    moved = now["moved"]
    assert moved and said_so == [
        ("Ravi", "Academic Reviewer", "Chapter Signed Off", about, "Not signed off",
         f"26 questions signed off: {moved} in another step, 0 worth a second look", ""),
        ("Nila", "Owner", "Chapter Opened", about, "Closed", "Open, with 26 questions for children", "All three are there."),
    ]  # fmt: skip
    with SessionLocal() as db:
        kept = db.scalars(select(SignOff)).one()
        assert (kept.moved, kept.worth_a_look, kept.marker_commit) == (moved, 0, COMMIT) and len(COMMIT) == 40


def test_the_courses_page_counts_what_is_open(owner):
    load_it(owner, COURSE)
    rows = lambda: [
        (c["isOpen"], bool(c["signedOffAt"]), c["changes"], c["short"])
        for c in owner.browser.get(AT).json()["courses"][0]["chapters"]
    ]
    assert rows() == [(False, False, 0, 0), (False, False, 0, 0)]
    read(owner)
    done(sign(owner))
    assert rows() == [(False, True, 0, 0), (False, False, 0, 0)]
    done(open_it(owner))
    assert rows() == [(True, True, 0, 0), (False, False, 0, 0)]
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 2 to 3."))
    assert rows() == [(True, True, 1, 0), (False, False, 0, 0)]
    done(take(owner, f"{Q}06"))  # The only one from daily life.
    assert rows()[0] == (True, True, 1, 1)


# --- what a child may be given: its five conditions, each broken by itself (G) -----


def test_1_only_the_newest_sign_off_counts(owner):
    on_children(owner)
    # Twenty: Q14 is new, and Q01 leaves with the next sign-off.
    more = copy.deepcopy(COURSE)
    more["questions"] = [q for q in more["questions"] if q["code"] != f"{Q}01"]
    for n, stem in ((14, "Add 6 and 3."), (15, "Add 1 and 3.")):
        more["questions"].append(
            {**ask(f"{Q}{n}", "Diagnostic", stem, str(9 if n == 14 else 4)), "chapter": "CH01", "skill": "S01"}
        )
    load_it(owner, more)
    before = every()
    assert f"{Q}01" in before and f"{Q}14" not in before
    read(owner)
    done(sign(owner))
    after = every()
    assert f"{Q}01" not in after and f"{Q}14" in after


def test_2_not_one_that_is_taken_back(owner, reviewer):
    on_children(owner)
    done(take(reviewer, f"{Q}01"))
    assert f"{Q}01" not in every() and len(every()) == 12
    assert page(owner)["openedAt"]  # The chapter stays open, and names the skill.
    assert len(page(owner)["short"]) == 1


def test_3_not_a_repeat(owner):
    twice = copy.deepcopy(COURSE)
    twice["questions"].append({**ask(f"{Q}99", "Diagnostic", "Add 2 and 3.", "5"), "chapter": "CH01", "skill": "S01"})
    on_children(owner, twice)
    assert f"{Q}99" not in every() and f"{Q}01" in every()
    with SessionLocal() as db:  # It is in the sign-off, and marked as what it is.
        assert (
            db.scalar(select(func.count()).select_from(SignOffItem).where(SignOffItem.repeat_of_id.is_not(None))) == 1
        )


def test_4_only_for_its_own_step_and_skill(owner):
    on_children(owner)
    one, other = given("S01"), given("S02")
    assert not set(one) - set(Step) and not {c for its in one.values() for c in its} & {
        c for its in other.values() for c in its
    }
    codes = [c for its in one.values() for c in its]
    assert len(codes) == len(set(codes)) == 13


def test_5_only_while_the_chapter_is_open(owner):
    on_children(owner)
    done(close(owner))
    assert every() == {} and page(owner)["openedAt"] is None
    done(open_it(owner))
    assert len(every()) == 13


# --- a new file changes nothing for a child ---------------------------------------


@pytest.mark.parametrize(
    ("what", "state"),
    [
        ({"stem": "Add 2 to 3."}, "changed"),
        ({"correct_answer": "6", "stem": "Add 3 and 3."}, "changed"),
        ({"skill": "S02"}, "moved"),
        ({"needs_a_person": True}, "gone"),
        ({"is_repeat": True, "repeat_of": f"{Q}02"}, "moved"),
    ],
)
def test_until_it_is_signed_off_again(owner, what, state):
    on_children(owner)
    before = given("S01"), given("S02")
    load_it(owner, changed(COURSE, "CH01-S01-Q01", **what))
    assert (given("S01"), given("S02")) == before
    now = page(owner)
    assert now["changes"][state] >= 1 and not now["signedOff"]["isThis"]
    read(owner)
    if now["mark"] and state in ("moved", "gone"):
        # The start of the skill is short without it, so an open chapter keeps what it has.
        said(sign(owner), 409, "SIGN_OFF_SHORT")
        done(close(owner))
    done(sign(owner))
    assert page(owner)["changes"] == {"new": 0, "changed": 0, "moved": 0, "gone": 0}


def test_a_new_step_waits_for_the_next_sign_off_too(owner):
    course = copy.deepcopy(COURSE)
    course["questions"].append({**ask(f"{Q}50", "Diagnostic", "Halve 8.", "4"), "chapter": "CH01", "skill": "S01"})
    on_children(owner, course)
    assert f"{Q}50" in given()["start"]
    load_it(owner, changed(course, "CH01-S01-Q50", stage="Fluency"))
    assert f"{Q}50" in given()["start"] and page(owner)["changes"]["moved"] == 1
    read(owner)
    done(sign(owner))
    assert f"{Q}50" in given()["practise"] and f"{Q}50" not in given()["start"]


def test_new_questions_and_new_titles_too(owner):
    on_children(owner)
    before = given()
    more = copy.deepcopy(COURSE)
    more["questions"].append({**ask(f"{Q}50", "Fluency", "Take 4 from 9.", "5"), "chapter": "CH01", "skill": "S01"})
    more["chapters"][0]["title"] = "Another Name"
    load_it(owner, more)
    assert given() == before and page(owner)["title"] == "Another Name" and page(owner)["changes"]["new"] == 1


def test_one_that_left_the_file_is_still_given_and_can_be_taken_back(owner):
    on_children(owner)
    less = copy.deepcopy(COURSE)
    less["questions"] = [q for q in less["questions"] if q["code"] != f"{Q}12"]
    load_it(owner, less)
    assert f"{Q}12" in every()
    _, its = skill(owner)
    assert [(q["code"], q["state"]) for q in its["gone"]] == [(f"{Q}12", "gone")]
    done(take(owner, f"{Q}12"))
    assert f"{Q}12" not in every()
    _, its = skill(owner)
    assert its["gone"] == [] and [q["code"] for q in its["sentBack"]] == [f"{Q}12"]
    # Children have already lost it, so it waits for no sign-off.
    assert page(owner)["changes"]["gone"] == 0


def test_a_skill_that_left_the_file_is_still_watched_while_children_have_it(owner):
    on_children(owner)
    less = copy.deepcopy(COURSE)
    less["chapters"][0]["skills"] = less["chapters"][0]["skills"][:1]
    less["chapters"][1]["skills"], less["links"] = less["chapters"][1]["skills"], []
    less["questions"] = [q for q in less["questions"] if not (q["chapter"] == "CH01" and q["skill"] == "S02")]
    load_it(owner, less)
    assert len(every("S02")) == 13 and page(owner)["short"] == []
    done(take(owner, "MADE-C3-CH01-S02-Q06"))
    now = page(owner)
    assert len(now["short"]) == 1 and now["short"][0] in {s["id"] for s in now["skills"]}


# --- taken back, and brought back -------------------------------------------------


def test_sent_back_in_the_studio_leaves_an_open_chapter_at_once(owner):
    on_children(owner)
    load_it(owner, changed(COURSE, "CH01-S01-Q01", status="REVIEW"))
    assert f"{Q}01" not in every() and page(owner)["openedAt"]
    with SessionLocal() as db:
        kept = db.scalars(select(Withdrawal)).one()
        assert (kept.source, kept.taken_by) == ("Curriculum Studio", "Nila")
    # And it can't be brought back before it is approved there again.
    said(bring(owner, f"{Q}01", 1), 409, "QUESTION_NOT_READY")


def test_the_faulty_words_never_come_back_with_the_corrected_question(owner):
    """Signed off, sent back, corrected, loaded, brought back: it isn't in the sign-off
    in these words, so nobody gets it. Least of all in the old ones."""
    on_children(owner)
    load_it(owner, changed(COURSE, "CH01-S01-Q01", status="REVIEW"))
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 3 to 2."))
    assert f"{Q}01" not in every()
    done(bring(owner, f"{Q}01"))
    assert f"{Q}01" not in every()
    assert lines("Question Brought Back")[-1].after == "In use again. It waits for the next sign-off"
    # Corrected once more, and the chapter signed off with that. Brought back before
    # the sign-off, for words that aren't the signed ones: that is no reason to hold it.
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add three to 2."))
    assert f"{Q}01" not in every()
    read(owner)
    owner.time.go(minutes=1)
    done(sign(owner))
    assert every()[f"{Q}01"] == "Add three to 2."


def test_a_clock_that_stands_still_doesnt_let_old_words_through(owner):
    on_children(owner)
    done(take(owner, f"{Q}01"))
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 3 to 2."))
    done(bring(owner, f"{Q}01"))
    with SessionLocal() as db:
        assert db.scalar(select(SignOff.at)) == db.scalar(select(Withdrawal.back_at))
    assert f"{Q}01" not in every()


def test_brought_back_in_the_very_words_that_were_signed_it_is_given_at_once(owner, reviewer):
    on_children(owner)
    before = given()
    done(take(owner, f"{Q}01"))
    owner.time.go(minutes=5)
    done(bring(reviewer, f"{Q}01"))
    assert given() == before
    took, brought = lines("Question Taken Back", "Question Brought Back")
    assert (took.who, took.about, took.reason) == ("Nila", f"Question {Q}01", WHY)
    assert (brought.who, brought.after) == ("Ravi", "In use again, as it was signed off")
    with SessionLocal() as db:
        kept = db.scalars(select(Withdrawal)).one()
        assert (kept.taken_by, kept.back_by, kept.back_version_id) == ("Nila", "Ravi", version_now(f"{Q}01"))
    # And taken back a second time, it is out again.
    done(take(owner, f"{Q}01"))
    assert f"{Q}01" not in every()


def test_words_that_come_back_later_are_not_the_signed_ones(owner):
    """The first wording again, as a third version: the mark must not say "the same"."""
    on_children(owner)
    done(take(owner, f"{Q}01"))
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 3 to 2."))
    done(bring(owner, f"{Q}01"))
    load_it(owner, COURSE)
    assert f"{Q}01" not in every() and not page(owner)["signedOff"]["isThis"]
    read(owner)
    owner.time.go(minutes=1)
    done(sign(owner))
    assert every()[f"{Q}01"] == "Add 2 and 3."


def test_taking_back_and_bringing_back_happen_once(owner):
    load_it(owner, COURSE)
    said(bring(owner, f"{Q}01"), 409, "QUESTION_IN")
    done(take(owner, f"{Q}01"))
    said(take(owner, f"{Q}01"), 409, "QUESTION_OUT")
    said(bring(owner, f"{Q}01", 1_000_000), 409, "SEEN_CHANGED")
    done(bring(owner, f"{Q}01"))
    assert len(lines("Question Taken Back", "Question Brought Back")) == 2
    said(take(owner, "NOT-A-QUESTION"), 404, "NOT_FOUND")


def test_after_a_take_back_the_same_file_shares_the_others_out_again(owner):
    course = copy.deepcopy(COURSE)
    course["questions"].append({**ask(f"{Q}50", "Diagnostic", "Halve 8.", "4"), "chapter": "CH01", "skill": "S01"})
    load_it(owner, course)
    read(owner)
    done(take(owner, f"{Q}06"))  # The only one from daily life.
    assert [s["enough"] for s in page(owner)["skills"]] == [False, True]
    load_it(owner, course)
    now = page(owner)["skills"]
    # Enough again, and its steps are other ones, so it is read once more.
    assert [(s["enough"], s["isRead"]) for s in now] == [(True, False), (True, True)]


def test_what_is_taken_back_is_no_change_that_waits(owner):
    on_children(owner)
    done(take(owner, f"{Q}01"))
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 2 to 3."))
    assert page(owner)["changes"]["changed"] == 0


def test_the_next_set_is_without_it_and_the_reading_still_stands(owner):
    load_it(owner, COURSE)
    read(owner)
    was = page(owner)["mark"]
    done(take(owner, f"{Q}13"))
    now = page(owner)
    assert now["mark"] != was and all(s["isRead"] for s in now["skills"]) and now["questions"] == 25
    said(post(owner, f"chapters/{now['id']}/sign-off", seen=was), 409, "SEEN_CHANGED")
    done(sign(owner))
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(SignOffItem)) == 25


# --- reading and signing off ------------------------------------------------------


def test_every_skill_is_read_before_the_chapter_is_signed_off(owner):
    load_it(owner, COURSE)
    said(sign(owner), 409, "SIGN_OFF_NOT_READ")
    read(owner, only="S01")
    said(sign(owner), 409, "SIGN_OFF_NOT_READ")
    read(owner, only="S02")
    done(sign(owner))
    said(sign(owner), 409, "SIGN_OFF_SAME")
    assert len(lines("Chapter Signed Off")) == 1


def test_a_new_file_asks_only_for_the_skills_it_changed(owner):
    load_it(owner, COURSE)
    read(owner)
    done(sign(owner))
    load_it(owner, changed(COURSE, "CH01-S01-Q01", hint="Count on from 3."))
    assert [s["isRead"] for s in page(owner)["skills"]] == [False, True]
    said(sign(owner), 409, "SIGN_OFF_NOT_READ")
    read(owner)
    done(sign(owner))


def test_a_skill_that_changed_while_it_was_read_isnt_read(owner):
    load_it(owner, COURSE)
    this, its = skill(owner)
    load_it(owner, changed(COURSE, "CH01-S01-Q01", hint="Count on from 3."))
    said(post(owner, f"chapters/{id_of('CH01')}/skills/{this}/read", seen=its["mark"]), 409, "SEEN_CHANGED")
    # A skill of another chapter isn't in this one.
    said(post(owner, f"chapters/{id_of('CH02')}/skills/{this}/read", seen=its["mark"]), 404, "NOT_FOUND")
    said(owner.browser.get(f"{AT}/chapters/{id_of('CH02')}/skills/{this}"), 404, "NOT_FOUND")
    said(owner.browser.get(f"{AT}/chapters/999999"), 404, "NOT_FOUND")


def test_ticking_twice_is_one_reading(owner):
    load_it(owner, COURSE)
    this, its = skill(owner)
    for _ in range(2):
        done(post(owner, f"chapters/{id_of('CH01')}/skills/{this}/read", seen=its["mark"]))
    with SessionLocal() as db:
        kept = db.scalars(select(SkillRead)).one()
        assert (kept.questions, kept.who, kept.roles) == (13, "Nila", "Owner")


def test_a_chapter_with_nothing_in_it_cant_be_signed_off(owner):
    empty = {**COURSE, "questions": [q for q in COURSE["questions"] if q["chapter"] == "CH01"]}
    load_it(owner, empty)
    said(sign(owner, "CH02"), 409, "SIGN_OFF_EMPTY")


def test_an_open_chapter_isnt_signed_off_into_being_short(owner):
    on_children(owner)
    load_it(owner, changed(COURSE, "CH01-S01-Q06", needs_a_person=True))
    read(owner)
    said(sign(owner), 409, "SIGN_OFF_SHORT")
    assert f"{Q}06" in every()
    # One that was short already doesn't stop a sign-off that makes nothing worse.
    done(take(owner, f"{Q}06"))
    done(sign(owner))


# --- opening: three facts, each missing by itself (G) -----------------------------


def test_not_without_a_sign_off(owner):
    load_it(owner, COURSE)
    read(owner)
    said(open_it(owner), 409, "CHAPTER_NOT_SIGNED")


def test_not_without_enough_in_every_skill(owner):
    load_it(owner, COURSE)
    read(owner, "CH02")
    done(sign(owner, "CH02"))
    assert len(page(owner, "CH02")["short"]) == 2
    said(open_it(owner, "CH02"), 409, "CHAPTER_SHORT")


def test_not_when_only_the_new_file_has_enough(owner):
    """Counted on what is signed off, never on what is loaded."""
    less = changed(COURSE, "CH01-S01-Q06", needs_a_person=True)
    load_it(owner, less)
    read(owner)
    done(sign(owner))
    load_it(owner, COURSE)
    assert all(s["enough"] for s in page(owner)["skills"])
    said(open_it(owner), 409, "CHAPTER_SHORT")


def test_not_once_a_question_it_needs_is_taken_back(owner):
    load_it(owner, COURSE)
    read(owner)
    done(sign(owner))
    done(take(owner, f"{Q}06"))
    said(open_it(owner), 409, "CHAPTER_SHORT")


def test_a_question_that_isnt_approved_is_in_no_sign_off(owner):
    load_it(owner, changed(COURSE, "CH01-S01-Q13", status="DRAFT"))
    read(owner)
    done(sign(owner))
    with SessionLocal() as db:
        codes = db.scalars(
            select(Question.code)
            .join(QuestionVersion, QuestionVersion.question_id == Question.id)
            .join(SignOffItem, SignOffItem.version_id == QuestionVersion.id)
        )
        assert f"{Q}13" not in set(codes)


def test_a_new_skill_with_no_question_keeps_it_shut_and_one_that_left_doesnt(owner):
    more = copy.deepcopy(COURSE)
    more["chapters"][0]["skills"].append(
        {**more["chapters"][0]["skills"][0], "code": "S03", "title": "Skill S03", "sequence": 3}
    )
    load_it(owner, more)
    read(owner)
    done(sign(owner))
    said(open_it(owner), 409, "CHAPTER_SHORT")
    # The file drops that skill again, and nothing else about it changes.
    load_it(owner, COURSE)
    assert len(page(owner)["skills"]) == 2
    done(open_it(owner))


def test_only_the_sign_off_that_was_seen_is_opened(owner):
    load_it(owner, COURSE)
    read(owner)
    done(sign(owner))
    seen = page(owner)["signedOff"]["id"]
    done(take(owner, f"{Q}13"))
    done(sign(owner))
    said(post(owner, f"chapters/{id_of('CH01')}/open", seen=seen, why=WHY), 409, "SEEN_CHANGED")


def test_opening_and_closing_happen_once(owner):
    on_children(owner)
    said(open_it(owner), 409, "CHAPTER_OPEN")
    done(close(owner))
    said(close(owner), 409, "CHAPTER_CLOSED")
    assert [e.what for e in lines("Chapter Opened", "Chapter Closed")] == ["Chapter Opened", "Chapter Closed"]


# --- who, and why -----------------------------------------------------------------


def test_a_reviewer_signs_off_and_only_an_owner_opens(owner, reviewer):
    load_it(owner, COURSE)
    read(reviewer)
    done(sign(reviewer))
    said(open_it(reviewer), 403, "NOT_YOURS")
    done(open_it(owner))
    said(close(reviewer), 403, "NOT_YOURS")
    done(take(reviewer, f"{Q}13"))
    done(bring(reviewer, f"{Q}13"))


@pytest.mark.parametrize("why", ["", "   ", "short", ". . . . . . . .", "a\nb\tc"])
def test_what_children_lose_or_get_has_a_reason(owner, why):
    on_children(owner)
    said(close(owner, why=why), 400, "REASON_SHORT")
    said(take(owner, f"{Q}01", why), 400, "REASON_SHORT")
    done(take(owner, f"{Q}01", "उत्तर गलत लिखा है"))  # In any script.
    said(bring(owner, f"{Q}01", why=why), 400, "REASON_SHORT")
    said(take(owner, f"{Q}02", "x" * 301), 422, "NOT_READ")
    assert page(owner)["openedAt"]


def test_a_reason_is_kept_as_one_line(owner):
    load_it(owner, COURSE)
    done(take(owner, f"{Q}01", "  The key\nis\twrong\x00 here. "))
    assert lines("Question Taken Back")[0].reason == "The key is wrong here."


def test_no_word_of_a_question_is_in_change_history(owner):
    on_children(owner, changed(COURSE, "CH01-S01-Q01", stem="Zebracorn plus 3.", correct_answer="5"))
    done(take(owner, f"{Q}01"))
    done(bring(owner, f"{Q}01"))
    assert "Zebracorn" not in owner.browser.get("/api/control/history").text


@pytest.mark.parametrize(
    "sql",
    [
        "update sign_offs set who = 'x'",
        "delete from sign_offs",
        "update sign_off_items set step = 'fix'",
        "delete from sign_off_items",
        "update skill_reads set who = 'x'",
        "delete from skill_reads",
        "update withdrawals set why = 'x'",
        "update withdrawals set at = now()",
        "update withdrawals set question_id = 1",
        "update withdrawals set taken_by = 'x'",
        "delete from withdrawals",
    ],
)
def test_the_database_itself_keeps_what_was_done(owner, db, sql):
    on_children(owner)
    done(take(owner, f"{Q}01"))
    with pytest.raises(ProgrammingError, match="permission denied"):
        db.execute(text(sql))


@pytest.mark.parametrize(
    "sql",
    [
        # Brought back, and not said by whom, why or for which words.
        "update withdrawals set back_at = now()",
        "update withdrawals set back_at = now(), back_by = 'x', back_why = 'x'",
        "update withdrawals set back_version_id = 1",
        # Taken back here, and not said by whom.
        "insert into withdrawals (question_id, source, why, at) select question_id, 'Krama', 'x', now() from withdrawals",
        "update chapters set opened_at = null",
        "update chapters set opened_by = null",
    ],
)
def test_the_database_itself_refuses_half_a_record(owner, db, sql):
    """The rule for what a child may be given leans on the first of these (given.py)."""
    on_children(owner)
    done(take(owner, f"{Q}01"))
    with pytest.raises(IntegrityError, match="ck_withdrawals|ck_chapters"):
        db.execute(text(sql))


# --- several at once --------------------------------------------------------------


def together(*jobs):
    """All of them at the same moment, each over its own connection."""
    answers, gate = [None] * len(jobs), threading.Barrier(len(jobs))

    def run(n, job):
        gate.wait()
        answers[n] = job()

    threads = [threading.Thread(target=run, args=(n, job)) for n, job in enumerate(jobs)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return sorted(a.status_code for a in answers)


def test_no_change_is_made_while_another_change_of_a_course_is(owner, db):
    on_children(owner)
    this, its = skill(owner)
    chapter = f"chapters/{id_of('CH01')}"
    seen = page(owner)["mark"]
    loading.hold_courses(db)  # Somebody's load is under way.
    tries = [
        lambda: take(owner, f"{Q}13"),
        lambda: bring(owner, f"{Q}13"),
        lambda: close(owner),
        lambda: post(owner, f"{chapter}/open", seen=1, why=WHY),
        lambda: post(owner, f"{chapter}/sign-off", seen=seen),
        lambda: post(owner, f"{chapter}/skills/{this}/read", seen=its["mark"]),
    ]
    assert together(*tries) == [503] * len(tries)
    db.rollback()
    assert page(owner)["openedAt"] and len(every()) == 13


def test_two_who_sign_off_at_once_make_one_sign_off(owner):
    load_it(owner, COURSE)
    read(owner)
    seen, where = page(owner)["mark"], f"chapters/{id_of('CH01')}/sign-off"
    assert together(*[lambda: post(owner, where, seen=seen)] * 4) == [204, 409, 409, 409]
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(SignOff)) == 1


def test_a_take_back_and_a_sign_off_at_once_never_sign_what_is_out(owner):
    load_it(owner, COURSE)
    read(owner)
    seen, where = page(owner)["mark"], f"chapters/{id_of('CH01')}/sign-off"
    assert together(lambda: post(owner, where, seen=seen), lambda: take(owner, f"{Q}13"))[0] == 204
    with SessionLocal() as db:
        signed = db.scalar(select(SignOff.questions))
    # Whichever came first, no child is given it.
    if signed is None:
        done(sign(owner))
    done(open_it(owner)) if not page(owner)["short"] else None
    assert f"{Q}13" not in every()


# --- the page ---------------------------------------------------------------------


def test_a_question_as_the_reviewer_reads_it(owner):
    course = changed(COURSE, "CH01-S01-Q01", stem="Drill 2: Add 2 and 3.", hint="Is it 5?", accepted_variants="5|05")
    course["questions"].append({**ask(f"{Q}99", "Diagnostic", "Add 4 and 3.", "7"), "chapter": "CH01", "skill": "S01"})
    load_it(owner, course)
    _, its = skill(owner)
    by = {q["code"][-3:]: q for q in its["questions"]}
    assert [q["step"] for q in its["questions"]] == sorted((q["step"] for q in its["questions"]), key=list(Step).index)
    one = by["Q01"]
    assert (one["stem"], one["answer"], one["hint"], one["working"], one["alsoRight"]) == (
        "Drill 2: Add 2 and 3.",
        "5",
        "Is it 5?",
        "It is so.",
        ["05"],
    )
    assert one["worthALook"] == ["label"] and one["options"] == [] and one["picture"] is None
    many_ = by["Q04"]
    assert [(o["letter"], o["words"], o["right"]) for o in many_["options"]] == [
        ("A", "1", False),
        ("B", "2", True),
        ("C", "3", False),
        ("D", "4", True),
    ]
    assert by["Q03"]["answer"] == "4"
    assert by["Q07"]["picture"].startswith("data:image/svg+xml;base64,")
    assert by["Q06"]["unit"]
    assert by["Q99"]["repeatOf"] == f"{Q}02" and by["Q02"]["repeatOf"] is None
    assert page(owner)["worthALook"] == 1


def test_the_twin_of_one_taken_back_is_pointed_out(owner):
    course = copy.deepcopy(COURSE)
    course["questions"].append({**ask(f"{Q}99", "Diagnostic", "Add 4 and 3.", "7"), "chapter": "CH01", "skill": "S01"})
    load_it(owner, course)
    done(take(owner, f"{Q}99"))
    _, its = skill(owner)
    notes = {q["code"]: (q["worthALook"], bool(q["takenBack"])) for q in its["questions"]}
    assert notes[f"{Q}02"] == (["same as one taken back"], False) and notes[f"{Q}99"] == ([], True)


def test_the_page_shows_what_children_have_beside_what_is_new(owner):
    on_children(owner)
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 2 to 3."))
    _, its = skill(owner)
    one = next(q for q in its["questions"] if q["code"] == f"{Q}01")
    assert (one["state"], one["stem"], one["stillGiven"]["stem"]) == ("changed", "Add 2 to 3.", "Add 2 and 3.")
    assert all(q["stillGiven"] is None and q["state"] is None for q in its["questions"] if q["code"] != f"{Q}01")
    # Moved to another skill: it is still given in the old one, and the page there says so.
    load_it(owner, changed(COURSE, "CH01-S01-Q12", skill="S02"))
    _, its = skill(owner, "S01")
    assert [(q["code"], q["state"]) for q in its["gone"]] == [(f"{Q}12", "moved")]
    done(take(owner, f"{Q}12"))
    _, its = skill(owner, "S01")
    assert its["gone"] == []


def test_the_pages_ask_the_database_the_same_few_things(owner):
    """R2."""
    three = {**COURSE, "questions": COURSE["questions"][:3]}

    def asked(where) -> int:
        count = 0

        def one(*_):
            nonlocal count
            count += 1

        event.listen(engine, "before_cursor_execute", one)
        assert owner.browser.get(where).status_code == 200
        event.remove(engine, "before_cursor_execute", one)
        return count

    load_it(owner, three)
    this, _ = skill(owner)
    places = [f"{AT}/chapters/{id_of('CH01')}", f"{AT}/chapters/{id_of('CH01')}/skills/{this}"]
    few = [asked(p) for p in places]
    load_it(owner, COURSE)
    assert [asked(p) for p in places] == few


def test_two_courses_have_a_chapter_one_each(owner):
    load_it(owner, COURSE)
    load_it(owner, made_up("4"))
    one, other = id_of("CH01"), id_of("CH01", "ICSE Class 4 Mathematics")
    assert one != other
    read(owner)
    done(sign(owner))
    done(open_it(owner))
    assert owner.browser.get(f"{AT}/chapters/{other}").json()["signedOff"] is None
    assert len(every()) == 13


def test_changes_are_counted_before_they_are_made(owner, monkeypatch):
    load_it(owner, COURSE)
    monkeypatch.setitem(LIMITS, "course change", Limit(1, 60))
    done(take(owner, f"{Q}01"))
    said(take(owner, f"{Q}02"), 429, "TOO_FAST")


def test_a_report_made_before_a_take_back_is_no_longer_true(owner):
    load_it(owner, COURSE)
    waiting = report(owner, changed(COURSE, "CH01-S01-Q01", hint="Count on."))
    done(take(owner, f"{Q}02"))
    said(owner.browser.post(f"{AT}/file/{waiting['id']}/dry-run"), 409, "FILE_OLD_REPORT")


def test_no_file_changes_who_is_open(owner):
    on_children(owner)
    opened = page(owner)["openedAt"]
    load_it(owner, changed(COURSE, "CH01-S01-Q01", stem="Add 2 to 3."))
    assert page(owner)["openedAt"] == opened
    assert len(full("X")) == 13
