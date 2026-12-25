"""Makes tests/shared_answers.json: made-up questions and answers from the school
version's own marking tests and more of ours, each with the verdict the school
version's code gives (M1).

Run after copy_marker.py has taken a newer commit, with the school version's Python
and a clean clone of it at that commit:

    python scripts/shared_answers.py <the clone> <the bank's wordings>

It runs the school's marking tests and writes down every question and answer that
reaches the marker. The second file is a JSON list with the wording of every real
question. A question that reads like a real one is left out, because this repository
is public. That file never goes into Git.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

LIST = Path(__file__).resolve().parent.parent / "tests" / "shared_answers.json"
TESTS = (
    "test_units_marking.py",
    "test_marking_audit_batch_a.py",
    "test_marking_forms_244.py",
    "test_chosen_students_and_blanks.py",
    "test_cisce_converter.py",
    "test_figures.py",
    "test_learning.py",
)

# Ours, for what those tests leave to a real question's wording or don't mark at all:
# units read from the words, lists, ratios, clock times, powers, mixed measures and
# answers in several boxes. Every wording is made up. The school's code gives the verdict.
NUMBER, WORDS, ORDER = "Numeric Entry", "Text Entry", "Ordering"
STATED, NEEDED = {"unit_rule": "STATED"}, {"unit_rule": "REQUIRED"}
MORE = (
    # The unit is only in the words of the question.
    (
        NUMBER,
        "Nila skips from 4:10 to 4:55. For how many minutes does she skip?",
        "45",
        STATED,
        ["45", "45 min", "45 minutes", "45 m", "45 h", "45 seconds", "₹45", "46 min", "0.75 h"],
    ),
    (
        NUMBER,
        "A snail crawls 3 m 20 cm. Write the distance in centimetres.",
        "320",
        STATED,
        ["320", "320 cm", "320cm", "320 cms", "320 m", "3.2 m", "320 mm", "3 m 20 cm", "32 cm"],
    ),
    (
        NUMBER,
        "Change 7 kg of clay into grams.",
        "7000",
        STATED,
        ["7000", "7,000 g", "7000 gm", "7000 grams", "7 kg", "7000 kg", "7000 ml"],
    ),
    (
        NUMBER,
        "How many litres does the red bucket hold?",
        "12",
        STATED,
        ["12", "12 l", "12 L", "12 litres", "12 ltr", "12 ml", "12 buckets"],
    ),
    (NUMBER, "How many litre jars fill the drum?", "12", STATED, ["12", "12 l", "12 jars", "12 kg"]),
    (NUMBER, "A tortoise walks for a while. Give your answer in m.", "15", STATED, ["15", "15 m", "15 min", "15 km"]),
    (NUMBER, "A kite is flown twice. How many minutes and seconds in all?", "15", STATED, ["15", "15 min", "15 s"]),
    (
        NUMBER,
        "Find the area of the mat in cm².",
        "48",
        STATED,
        ["48", "48 cm²", "48 cm2", "48 cm^2", "48 sq cm", "48 square centimetres", "48 cm", "48 m²"],
    ),
    (
        NUMBER,
        "A toy train goes 90 km in 3 hours. How far does it go every hour?",
        "30",
        STATED,
        ["30", "30 km", "30 km/h", "30 kmph", "30 h", "30 m"],
    ),
    # The unit has to be written.
    (
        NUMBER,
        "How long is Tuli’s ribbon?",
        "85",
        {**NEEDED, "answer_unit": "cm"},
        ["85 cm", "85", "85 centimeters", "85 CM.", "0.85 m", "85 m", "850 mm", "cm", "85 85 cm"],
    ),
    (
        NUMBER,
        "How long is Tuli’s ribbon?",
        "85",
        {**NEEDED, "answer_unit": "cm", "marks": 3, "unit_mark": 1},
        ["85 cm", "85", "0.85 m", "84", "84 cm"],
    ),
    (
        NUMBER,
        "How long is Tuli’s ribbon?",
        "85",
        {**NEEDED, "answer_unit": "cm", "marks": 2, "unit_mark": 0},
        ["85 cm", "85", "85 m"],
    ),
    (
        NUMBER,
        "How long is Tuli’s ribbon?",
        "85",
        {**NEEDED, "answer_unit": "cm", "allow_unit_conversion": True, "marks": 2},
        ["85 cm", "85", "0.85 m", "850 mm", "0.00085 km", "85 kg", "85 m"],
    ),
    (
        NUMBER,
        "What did the lamp cost?",
        "1250",
        {**NEEDED, "answer_unit": "rupee"},
        ["₹1250", "₹ 1,250", "Rs. 1250", "Rs 1250", "1250 rupees", "1250", "$1250", "1250 paise", "INR 1250"],
    ),
    (
        NUMBER,
        "How cold was the ice room?",
        "-6",
        {**NEEDED, "answer_unit": "celsius"},
        ["-6 °C", "−6°C", "- 6 degrees Celsius", "6 °C", "-6", "-6 °", "-6 c"],
    ),
    (NUMBER, "How long is the string?", "85", NEEDED, ["85", "85 cm", "85 kg", "86 cm"]),
    # An allowed difference, and rounding with a 5 going up.
    (NUMBER, "Read the scale.", "4.5", {"numeric_tolerance": "0.1"}, ["4.4", "4.5", "4.6", "4.39", "4.61", "4.50"]),
    (
        NUMBER,
        "Read the scale.",
        "4.5 kg",
        {**STATED, "answer_unit": "kg", "numeric_tolerance": "0.1", "allow_unit_conversion": True},
        ["4400 g", "4.6 kg", "4390 g", "4.4", "4.5 l"],
    ),
    (NUMBER, "Share it and round to one place.", "2.35", {"decimal_places": 1}, ["2.4", "2.35", "2.3", "2.44", "2.45"]),
    (NUMBER, "Share it and round to a whole number.", "2.5", {"decimal_places": 0}, ["3", "2", "2.5", "3.49"]),
    # A count, and what a question's own words allow.
    (
        NUMBER,
        "How many beads are on the thread?",
        "36",
        {},
        ["36", "36 beads", "36 cm", "₹36", "36.0", "+36", "thirty-six"],
    ),
    (
        NUMBER,
        "Tuli rides 14 km and then 8 km. How far is that?",
        "22",
        {},
        ["22", "22 km", "22 kms", "22 m", "22 kg", "22 km/h"],
    ),
    (
        NUMBER,
        "What part of the wall is painted?",
        "3/4",
        {"accepted_variants": "0.75|75%"},
        ["3/4", "3 / 4", "0.75", "75%", "75 %", "6/8", ".75", "4/3"],
    ),
    (NUMBER, "What part of the wall is painted?", "1 1/2", {}, ["1 1/2", "1  1/2", "11/2", "3/2", "1.5"]),
    (NUMBER, "Add the two rolls.", "1,00,000", {}, ["100000", "1,00,000", "100,000", "1 00 000", "10000", "1e5"]),
    # Lists.
    (
        WORDS,
        "Write the next two numbers.",
        "24, 30",
        {},
        ["24, 30", "24,30", "24 30", "24 and 30", "30, 24", "2430", "24;30"],
    ),
    (
        WORDS,
        "Write the next three numbers.",
        "1,000, 1,500, 2,000",
        {},
        ["1,000, 1,500, 2,000", "1000, 1500, 2000", "1000 1500 2000", "1000,1500", "1,000 1,500 2,000"],
    ),
    (
        WORDS,
        "Name the squares the frog lands on.",
        "(2,3), (4,1)",
        {},
        ["(2,3), (4,1)", "(2, 3) (4, 1)", "(4,1), (2,3)", "2,3,4,1"],
    ),
    # Ratios and the time on a clock.
    (WORDS, "Compare blue tiles with white ones.", "2:5", {}, ["2:5", "2 : 5", "5:2", "2/5", "2 to 5", "4:10"]),
    (
        WORDS,
        "When does the play begin?",
        "6:15 p.m.",
        {},
        ["6:15 pm", "6:15 P.M.", "6:15pm", "6 : 15 p.m.", "6:15", "6:15 a.m.", "18:15"],
    ),
    (
        WORDS,
        "What does the clock say?",
        "quarter to 7",
        {},
        ["quarter to 7", "Quarter to 7", "7", "quarter past 7", "6:45"],
    ),
    # The unknown, powers and signs.
    (WORDS, "Find the missing number.", "n = 14", {}, ["n = 14", "n=14", "14", "m = 14", "n = 41", "14 = n"]),
    (WORDS, "Write it as a power.", "5³", {}, ["5³", "5^3", "5**3", "5^(3)", "5 ^ 3", "53", "5x3", "125"]),
    (WORDS, "Write a sum for the picture.", "6 × 4", {}, ["6 × 4", "6x4", "6*4", "6 X 4", "4 × 6", "24", "6 + 4"]),
    (
        WORDS,
        "Which number is it?",
        "eight thousand and six",
        {},
        ["eight thousand and six", "Eight Thousand And Six", "8006", "eight"],
    ),
    (WORDS, "Up or down, and by how much?", "Down 9", {}, ["down 9", "9", "Up 9", "down 9.", "down  9"]),
    # Two units in one answer.
    (
        WORDS,
        "How far is the well?",
        "2 km 350 m",
        {},
        ["2 km 350 m", "2km 350m", "2 km and 350 m", "2 kilometres 350 metres", "350 m 2 km", "2350 m", "2 km 35 m"],
    ),
    (
        NUMBER,
        "How heavy is the sack?",
        "4 kg 80 g",
        {},
        ["4 kg 80 g", "4kg 80g", "4 kg, 80 g", "4 kg 80 gm", "4080 g", "4 kg 800 g"],
    ),
    # Several boxes.
    (
        NUMBER,
        "Share the marbles. Enter bags;left over.",
        "13;2",
        {"marks": 2},
        ["13;2", "13; 2", "2;13", "13", "13;", ";2", "13;2;0", "13 bags;2"],
    ),
    (
        WORDS,
        "Describe the turn.",
        "Angle 90; turns 3",
        {},
        ["Angle 90; turns 3", "90;3", "3;90", "turns 90; angle 3", "90; 4"],
    ),
    (WORDS, "Solve both.", "x = 4; y = 7", {}, ["x = 4; y = 7", "4;7", "y = 4; x = 7", "7;4", "x=4;7"]),
    (
        ORDER,
        "Put the ribbons in order, shortest first: 90 cm, 25 cm, 40 cm.",
        "25;40;90",
        {},
        ["25;40;90", "25 cm;40 cm;90 cm", "90;40;25", "25;40", "25,40,90", "25 kg;40;90"],
    ),
    # Choices, and an answer that isn't one.
    ("Single Select", "Which one is a kite?", "C", {}, ["C", "c", " C ", "B", "C,D", "", None, "   "]),
    ("Multi Select", "Which are even?", "A,D", {}, ["A,D", "D, A", "a,d", "A", "A,B,D", "", None]),
    (NUMBER, "How many beads are on the thread?", "0", {}, ["0", "00", "-0", "", " ", None, "none", "o"]),
    (WORDS, "Explain how you know.", "Any good reason", {"auto_gradable": False}, ["Any good reason", "", None]),
    ("Constructed Response", "Explain how you know.", "Any good reason", {}, ["Any good reason", ""]),
)

# Runs inside the school version's tests. It steps in after their settings are made
# and before a test file is loaded, because those take the marker's functions by name.
WATCHER = """
import hashlib, json, os

FIELDS = ("question_type", "stem", "correct_answer", "marks", "auto_gradable", "accepted_variants",
          "response_format", "answer_unit", "unit_rule", "allow_unit_conversion", "numeric_tolerance",
          "decimal_places", "unit_mark")
BOX = ("answer_blanks", "answer_blank_labels", "answer_instruction", "answer_needs_unit", "answer_unit_label")
seen, drawn, where, writing = {}, {}, [""], []


def pytest_sessionstart(session):
    from app.services import figures, learning_service as marker

    grade, draw = marker.grade_answer_detail, figures.render_svg
    box = {name: getattr(marker, name) for name in BOX}

    def keep(question):
        fields = {name: getattr(question, name) for name in FIELDS}
        fields = {name: value for name, value in fields.items() if value is not None}
        # These functions ask each other, and only the test's own question is kept.
        writing.append(1)
        facts = {name: box[name](question) for name in BOX}
        writing.clear()
        return seen.setdefault(json.dumps(fields, sort_keys=True), {
            "from": where[0], "question": fields, "box": facts, "answers": {}})

    def marked(question, answer):
        got = grade(question, answer)
        if where[0]:
            keep(question)["answers"][json.dumps(answer)] = [answer, got.is_correct, got.score, got.note]
        return got

    def asked_about(name):
        def ask(question):
            if where[0] and not writing:
                keep(question)
            return box[name](question)
        return ask

    def render_svg(spec):
        svg = draw(spec)
        drawn[json.dumps(spec, sort_keys=True)] = [spec, hashlib.sha256(svg.encode()).hexdigest()[:16]]
        return svg

    # Ours first, so that they are there whatever the tests do.
    where[0] = "Krama Home"
    for kind, stem, key, others, answers in json.loads(os.environ["KRAMA_MORE"]):
        question = marker.Question(**{
            "question_type": kind, "stem": stem, "correct_answer": key, "marks": 1, "auto_gradable": True, **others})
        for answer in answers:
            marked(question, answer)

    marker.grade_answer_detail, figures.render_svg = marked, render_svg
    for name in BOX:
        setattr(marker, name, asked_about(name))


def pytest_runtest_setup(item):
    where[0] = item.nodeid.split("::")[0].removeprefix("tests/")
    # A test with a database walks through a page. It marks nothing new.
    if {"db_session", "client"} & set(item.fixturenames):
        where[0] = ""


def pytest_sessionfinish(session, exitstatus):
    for of in seen.values():
        of["answers"] = list(of["answers"].values())
    with open(os.environ["KRAMA_SEEN"], "w", encoding="utf-8") as file:
        json.dump({"questions": list(seen.values()), "drawings": list(drawn.values())}, file)
"""


def shape(words: str | None) -> str:
    """A wording with its numbers out, so the same question with others still matches."""
    return " ".join(re.sub(r"\d[\d,./:]*", "#", words or "").lower().split())


def main(clone: Path, wordings: Path) -> None:
    def git(*what: str) -> str:
        return subprocess.run(
            ["git", "-C", str(clone), *what], check=True, capture_output=True, text=True
        ).stdout.strip()

    commit = json.loads((LIST.parent.parent / "app" / "marking" / "SOURCE.json").read_text("utf-8"))["commit"]
    if git("rev-parse", "HEAD") != commit or git("status", "--porcelain", "--untracked-files=no"):
        sys.exit(f"That clone has to stand at {commit}, with nothing changed in it. Nothing was written.")
    real = {shape(one) for one in json.loads(wordings.read_text("utf-8"))}

    with tempfile.TemporaryDirectory() as folder:
        (Path(folder) / "krama_watcher.py").write_text(WATCHER, encoding="utf-8")
        seen = Path(folder) / "seen.json"
        done = subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "-p", "krama_watcher", *(f"tests/{name}" for name in TESTS)],
            cwd=clone / "backend",
            env={
                **{name: os.environ[name] for name in ("PATH", "SYSTEMROOT") if name in os.environ},
                "PYTHONPATH": os.pathsep.join((folder, ".")),
                "PYTHONUTF8": "1",
                "PGTZ": "UTC",
                "KRAMA_SEEN": str(seen),
                "KRAMA_MORE": json.dumps(MORE),
            },
            capture_output=True,
            text=True,
            check=False,
        )
        if done.returncode:
            sys.exit(
                f"The school version's tests did not all pass. Nothing was written.\n{(done.stdout + done.stderr)[-2000:]}"
            )
        got = json.loads(seen.read_text("utf-8"))

    left_out = [one for one in got["questions"] if shape(one["question"].get("stem")) in real - {""}]
    questions = [one for one in got["questions"] if one not in left_out and one["answers"]]
    boxes_only = [one for one in got["questions"] if one not in left_out and not one["answers"]]
    lines = ",\n".join("  " + json.dumps(one, ensure_ascii=False) for one in questions + boxes_only)
    drawings = ",\n".join("  " + json.dumps(one, ensure_ascii=False) for one in got["drawings"])
    LIST.write_text(
        f'{{\n "commit": "{commit}",\n "questions": [\n{lines}\n ],\n "drawings": [\n{drawings}\n ]\n}}\n',
        encoding="utf-8",
        newline="\n",
    )
    print(done.stdout.strip().splitlines()[-1])
    print(f"{len(questions) + len(boxes_only)} questions, {sum(len(one['answers']) for one in questions)} answers")
    print(f"{len(got['drawings'])} drawings")
    print(f"Left out, too like a real question: {len(left_out)}")
    for test, times in Counter(one["from"] for one in left_out).items():
        print(f"  {test}: {times}")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description="The shared list of made-up answers and their verdicts.")
    asked.add_argument("clone", type=Path)
    asked.add_argument("wordings", type=Path)
    given = asked.parse_args()
    main(given.clone.resolve(), given.wordings.resolve())
