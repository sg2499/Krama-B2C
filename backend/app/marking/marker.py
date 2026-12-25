"""Made by scripts/copy_marker.py from the school version. SOURCE.json says from which
commit. Never changed here: change it there, then copy it again."""

import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from app.marking import units
from app.marking.question import Question
from app.marking.unit_reader import answer_unit_from_question

_SUPERSCRIPT_DIGITS = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻", "0123456789-")
_SUPERSCRIPT_RUN = re.compile(r"[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+")
_DASHES = str.maketrans({"−": "-", "–": "-", "—": "-", "‒": "-", "﹣": "-", "－": "-"})
_THOUSANDS = re.compile(r"(?<![\d.,])(\d{1,3}(?:,\d{2,3})+)(?![\d,])")
_BRACED_EXPONENT = re.compile(r"\^\s*[({]\s*([^)}]+?)\s*[)}]")
_TIMES_SIGN = re.compile(r"\s*[×*·∙⋅]\s*")
_TIMES_LETTER_X = re.compile(r"(?<=[\d)])\s*x\s*(?=[\d(])")
_OPERATOR_SPACES = re.compile(r"\s*([+\-×÷/^=<>():])\s*")
_LEADING_VARIABLE = re.compile(r"^[a-z]\s*=\s*")
_MERIDIEM = re.compile(r"(?<=\d)\s*([ap])\s*\.?\s*m\s*\.?(?![a-z])")
_COMMA_THEN_SPACE = re.compile(r",\s+")


def _list_parts(text: str) -> list[str] | None:
    if _COMMA_THEN_SPACE.search(text):
        return _COMMA_THEN_SPACE.split(text.strip())
    if "," in text and not units.is_grouped_number(text):
        return text.strip().split(",")
    return None


def _list_values(text: str, count: int) -> list[str] | None:
    for parts in (_COMMA_THEN_SPACE.split(text), text.split(","), text.split()):
        if len(parts) == count:
            values = [_normalize_value(part, as_list=False) for part in parts]
            if all(values):
                return values
    return None


def _normalize_value(text: str, *, as_list: bool | None = None) -> str:
    value = text.lower().translate(_DASHES)
    value = _SUPERSCRIPT_RUN.sub(lambda m: "^" + m.group(0).translate(_SUPERSCRIPT_DIGITS), value)
    value = value.replace("**", "^")
    value = _BRACED_EXPONENT.sub(r"^\1", value)
    value = _MERIDIEM.sub(r" \1m", value)
    if as_list is None:
        as_list = _list_parts(value) is not None
    if as_list and _COMMA_THEN_SPACE.search(value):
        parts = [_normalize_value(part, as_list=False) for part in _COMMA_THEN_SPACE.split(value)]
        return _OPERATOR_SPACES.sub(r"\1", " ".join(p for p in parts if p)).strip()
    value = _THOUSANDS.sub(lambda m: m.group(1).replace(",", ""), value)
    value = value.replace(",", " ")
    value = _TIMES_SIGN.sub("×", value)
    value = _TIMES_LETTER_X.sub("×", value)
    value = _OPERATOR_SPACES.sub(r"\1", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value.rstrip(". ").strip()


def _drop_variable(value: str) -> str:
    return _LEADING_VARIABLE.sub("", value)


def _variable_name(value: str) -> str | None:
    match = _LEADING_VARIABLE.match(value)
    return match.group(0)[0] if match else None


def _names_a_different_unknown(given: str, expected: str) -> bool:
    given_name, expected_name = _variable_name(given), _variable_name(expected)
    return bool(given_name) and bool(expected_name) and given_name != expected_name


def _value_without_labels(normalized: str) -> str | None:
    tokens = normalized.split(" ")
    if len(tokens) < 2:
        return None
    kept = [t for t in tokens if re.search(r"[\d^×/=()+]", t)]
    if not kept or len(kept) == len(tokens) or not any(re.search(r"\d", t) for t in kept):
        return None
    dropped = [t for t in tokens if t not in kept]
    if not all(re.fullmatch(r"[a-z]{3,}", t) for t in dropped):
        return None
    return " ".join(kept)


_LEADING_CURRENCY_RE = re.compile(r"^(rs\.?|inr|usd)\s*|^[₹$]\s*", re.IGNORECASE)
_UNMEASURED_UNITS = ("weeks", "week", "months", "month")
_TRAILING_UNIT_RE = re.compile(
    r"\s*(" + "|".join(re.escape(s) for s in units.spellings() + _UNMEASURED_UNITS) + r")\.?$",
    re.IGNORECASE,
)


def _numeric_value(text: str) -> float | None:
    cleaned = re.sub(r"\s+", " ", text.translate(_DASHES).replace(",", "")).strip()
    cleaned = re.sub(r"^([-+])\s+(?=\d)", r"\1", cleaned)
    cleaned = _LEADING_CURRENCY_RE.sub("", cleaned)
    cleaned = _TRAILING_UNIT_RE.sub("", cleaned).strip()
    cleaned = cleaned.lstrip("+")
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


ANY_UNIT = "*"


def _written_unit(text: str) -> str | None:
    cleaned = re.sub(r"\s+", " ", text.replace(",", "")).strip()
    if _LEADING_CURRENCY_RE.match(cleaned):
        return "rupee"
    match = _TRAILING_UNIT_RE.search(cleaned)
    if not match:
        return None
    word = match.group(1).lower().rstrip(".")
    return units.unit_code(word) or word


_SINGLE_LETTER_UNITS = ("g", "m", "l", "h", "s")


def _unit_pattern(spellings: tuple[str, ...], *, after_a_digit: bool) -> re.Pattern:
    body = "|".join(re.escape(s) for s in spellings)
    before = r"(?<![A-Za-z])" if after_a_digit else r"(?<![A-Za-z0-9])"
    return re.compile(before + "(" + body + r")(?![A-Za-z0-9])", re.IGNORECASE)


_UNIT_WORDS_RE = _unit_pattern(
    tuple(s for s in units.spellings() if s[:1].isalpha() and (len(s) > 1 or s in _SINGLE_LETTER_UNITS)),
    after_a_digit=False,
)
_UNIT_SYMBOLS_RE = _unit_pattern(
    tuple(s for s in units.spellings() if not s[:1].isalpha()),
    after_a_digit=True,
)
_UNIT_FRAGMENT_RE = re.compile(r"[A-Za-z]{2,}")


def units_named_in(stem: str | None) -> frozenset:
    text = stem or ""
    written = _UNIT_WORDS_RE.findall(text) + _UNIT_SYMBOLS_RE.findall(text) + _UNIT_FRAGMENT_RE.findall(text)
    found = {code for code in (units.unit_code(w) for w in written) if code}
    if "₹" in text:
        found.add("rupee")
    return frozenset(found | units.rates_from(found))


def _same_text(response_blank: str, candidate_blank: str, *, allow_label_drop: bool = False) -> bool:
    key_parts = _list_parts(candidate_blank)
    as_list = key_parts is not None
    given = _normalize_value(response_blank, as_list=as_list)
    expected = _normalize_value(candidate_blank, as_list=as_list)
    if given == expected:
        return True
    if key_parts is not None:
        expected_values = [_normalize_value(part, as_list=False) for part in key_parts]
        if _list_values(response_blank, len(expected_values)) == expected_values:
            return True
    if not _names_a_different_unknown(given, expected) and _drop_variable(given) == _drop_variable(expected):
        return True
    if not allow_label_drop:
        return False
    bare = _value_without_labels(expected)
    if bare is None:
        return False
    if given == bare:
        return True
    return not _names_a_different_unknown(given, bare) and _drop_variable(given) == _drop_variable(bare)


def _blank_matches(response_blank: str, candidate_blank: str, question_unit=None, *, allow_label_drop: bool = False) -> bool:
    if _same_text(response_blank, candidate_blank, allow_label_drop=allow_label_drop):
        return True
    response_value = _numeric_value(response_blank)
    candidate_value = _numeric_value(candidate_blank)
    if response_value is None or candidate_value is None or response_value != candidate_value:
        return False
    written = _written_unit(response_blank)
    if written is None or question_unit == ANY_UNIT or written == _written_unit(candidate_blank):
        return True
    allowed = question_unit if isinstance(question_unit, frozenset) else frozenset({question_unit} - {None})
    return written in allowed


def _blanks_match(response_blanks: list[str], candidate_blanks: list[str], question_unit: str | None = None) -> bool:
    allow_label_drop = len(candidate_blanks) > 1
    return len(response_blanks) == len(candidate_blanks) and all(
        _blank_matches(r, c, question_unit, allow_label_drop=allow_label_drop)
        for r, c in zip(response_blanks, candidate_blanks)
    )


def _candidate_answers(question: Question) -> list[str]:
    candidates = [question.correct_answer or ""]
    if question.accepted_variants:
        candidates.extend(question.accepted_variants.split("|"))
    return [c for c in candidates if c and c.strip()]


UNIT_RULES = ("NONE", "STATED", "REQUIRED")
WRONG_UNIT = "WRONG_UNIT"
UNIT_MISSING = "UNIT_MISSING"


@dataclass(frozen=True)
class MarkingRule:
    unit_rule: str
    answer_unit: str | None
    allow_conversion: bool
    tolerance: Decimal | None
    decimal_places: int | None
    unit_mark: int
    unit_source: str | None = None


@dataclass(frozen=True)
class GradeResult:
    is_correct: bool | None
    score: int | None
    note: str | None = None


def default_unit_rule(response_format: str | None) -> str:
    return "STATED" if "unit stated" in (response_format or "").lower() else "NONE"


def parse_tolerance(text: str | None) -> Decimal | None:
    if text is None or not str(text).strip():
        return None
    try:
        value = Decimal(str(text).strip())
    except InvalidOperation:
        return None
    if not value.is_finite() or value < 0:
        return None
    return value


def marking_rule(question: Question) -> MarkingRule:
    rule = (question.unit_rule or "").strip().upper()
    if rule not in UNIT_RULES:
        rule = default_unit_rule(question.response_format)
    unit = units.unit_code(question.answer_unit) if question.answer_unit else None
    source = "RECORDED" if unit else None
    if unit is None and rule in ("STATED", "REQUIRED"):
        unit = answer_unit_from_question(question.stem)
        source = "QUESTION" if unit else None
    unit_mark = question.unit_mark if question.unit_mark is not None and question.unit_mark >= 0 else 1
    places = question.decimal_places if question.decimal_places is not None and question.decimal_places >= 0 else None
    return MarkingRule(
        unit_rule=rule,
        answer_unit=unit,
        allow_conversion=bool(question.allow_unit_conversion),
        tolerance=parse_tolerance(question.numeric_tolerance),
        decimal_places=places,
        unit_mark=unit_mark,
        unit_source=source,
    )


def answer_instruction(question: Question) -> str | None:
    if (question.question_type or "").strip() != "Numeric Entry":
        return None
    rule = marking_rule(question)
    if not uses_measured_marking(question, rule) or not rule.answer_unit:
        return None
    if rule.unit_rule == "STATED":
        return f"Answer in {units.unit_label(rule.answer_unit)}."
    if rule.unit_rule == "REQUIRED":
        return "Write the number and the unit."
    return None


_BLANK_LABELS = re.compile(r"\bEnter\s+([A-Za-z][A-Za-z ]{0,30}(?:;\s*[A-Za-z][A-Za-z ]{0,30})+)", re.IGNORECASE)


def answer_blanks(question: Question) -> int:
    if (question.question_type or "").strip() not in ("Numeric Entry", "Text Entry"):
        return 1
    parts = [p for p in (question.correct_answer or "").split(";") if p.strip()]
    return max(1, min(len(parts), 20))


def answer_blank_labels(question: Question) -> list[str] | None:
    count = answer_blanks(question)
    if count < 2:
        return None
    match = _BLANK_LABELS.search(question.stem or "")
    if match:
        labels = [part.strip().rstrip(".").strip() for part in match.group(1).split(";")]
        if len(labels) == count and all(labels):
            return [label[:1].upper() + label[1:] for label in labels]
    return _labels_from_key(question, count)


def _labels_from_key(question: Question, count: int) -> list[str] | None:
    parts = [p.strip() for p in (question.correct_answer or "").split(";") if p.strip()]
    if len(parts) != count:
        return None
    labels = []
    for part in parts:
        found = re.match(r"^([A-Za-z][A-Za-z ]{0,24}?)\s+[-+]?[\d(]", part)
        if not found:
            return None
        labels.append(found.group(1).strip())
    if len({label.lower() for label in labels}) != count:
        return None
    return [label[:1].upper() + label[1:] for label in labels]


def answer_needs_unit(question: Question) -> bool:
    rule = marking_rule(question)
    return rule.unit_rule == "REQUIRED" and bool(rule.answer_unit) and uses_measured_marking(question, rule)


def answer_unit_label(question: Question) -> str | None:
    rule = marking_rule(question)
    if rule.unit_rule == "NONE" or not rule.answer_unit or not uses_measured_marking(question, rule):
        return None
    key = units.parse_measurement(question.correct_answer)
    one = key is not None and key.unit is None and key.number == 1
    return units.unit_label(rule.answer_unit, plural=not one)


def uses_measured_marking(question: Question, rule: MarkingRule) -> bool:
    if (question.question_type or "").strip() != "Numeric Entry":
        return False
    if len([p for p in (question.correct_answer or "").split(";") if p.strip()]) != 1:
        return False
    if rule.unit_rule in ("STATED", "REQUIRED") and rule.answer_unit:
        return True
    return (rule.tolerance is not None and rule.tolerance > 0) or rule.decimal_places is not None


def _mark_against(given: units.Measurement, expected: units.Measurement, rule: MarkingRule, marks: int) -> GradeResult:
    expected_unit = None if rule.unit_rule == "NONE" else (expected.unit or rule.answer_unit)
    given = units.Measurement(given.number, units.reads_as(given.written, given.unit, expected_unit), given.written)

    def same(number: Decimal) -> bool:
        return units.numbers_match(number, expected.number, tolerance=rule.tolerance, decimal_places=rule.decimal_places)

    if given.unit is None or expected_unit is None:
        if given.unit is not None and expected_unit is None and given.unit != expected.unit:
            return GradeResult(False, 0)
        if not same(given.number):
            return GradeResult(False, 0)
        if given.unit is None and expected_unit is not None and rule.unit_rule == "REQUIRED":
            kept = 0 if marks <= 1 else max(marks - rule.unit_mark, 0)
            if kept >= marks:
                return GradeResult(True, marks)
            return GradeResult(False, kept, UNIT_MISSING)
        return GradeResult(True, marks)

    if given.unit == expected_unit:
        return GradeResult(True, marks) if same(given.number) else GradeResult(False, 0)

    converted = units.convert(given.number, given.unit, expected_unit)
    if rule.allow_conversion and converted is not None:
        return GradeResult(True, marks) if same(converted) else GradeResult(False, 0)
    return GradeResult(False, 0, WRONG_UNIT if same(given.number) else None)


def _variant_fits_unit(variant: str, key: str | None, rule: MarkingRule) -> bool:
    written = units.parse_measurement(variant)
    if written is None and not rule.allow_conversion:
        words = {units.unit_code(word) for word in re.findall(r"[A-Za-z]+", variant)} - {None}
        return not words or words == {rule.answer_unit}
    if written is None or written.unit is None or written.unit == rule.answer_unit:
        return True
    if not rule.allow_conversion:
        return False
    expected = units.parse_measurement(key)
    if expected is None:
        return True
    amount = units.convert(written.number, written.unit, rule.answer_unit)
    target = expected.number if expected.unit in (None, rule.answer_unit) else units.convert(expected.number, expected.unit, rule.answer_unit)
    if amount is not None and target is not None and units.numbers_match(
        amount, target, tolerance=rule.tolerance, decimal_places=rule.decimal_places
    ):
        return True
    return written.number != expected.number


def _grade_measured(question: Question, response: str, rule: MarkingRule) -> GradeResult:
    marks = question.marks
    if not response:
        return GradeResult(False, 0)
    checks_unit = rule.unit_rule != "NONE" and bool(rule.answer_unit)
    variants = [v for v in (question.accepted_variants or "").split("|") if v.strip()]
    if checks_unit:
        variants = [v for v in variants if _variant_fits_unit(v, question.correct_answer, rule)]
    if any(_same_text(response, v) for v in variants):
        return GradeResult(True, marks)
    candidates = [c for c in [question.correct_answer or ""] + variants if c and c.strip()]
    given = units.parse_measurement(response)
    if given is None and not checks_unit:
        is_correct, score = _grade_answer_text(question, response)
        return GradeResult(is_correct, score)
    best = GradeResult(False, 0)
    for candidate in candidates:
        expected = units.parse_measurement(candidate)
        if expected is None:
            if _blank_matches(response, candidate, rule.answer_unit):
                return GradeResult(True, marks)
            continue
        if given is None:
            continue
        result = _mark_against(given, expected, rule, marks)
        if result.is_correct:
            return result
        if (result.score, result.note is not None) > (best.score, best.note is not None):
            best = result
    if given is None and best.score == 0:
        if any(_blank_matches(response, candidate, rule.answer_unit) for candidate in candidates):
            return GradeResult(True, marks)
    return best


def answer_is_blank(response_text: str | None, *, has_file: bool) -> bool:
    return not (response_text or "").strip() and not has_file


def grade_answer_detail(question: Question, response_text: str | None) -> GradeResult:
    if question.auto_gradable:
        rule = marking_rule(question)
        if uses_measured_marking(question, rule):
            return _grade_measured(question, (response_text or "").strip(), rule)
    is_correct, score = _grade_answer_text(question, response_text)
    return GradeResult(is_correct, score)


_COMPOUND_UNIT = {
    "km": "km", "kilometre": "km", "kilometres": "km", "kilometer": "km", "kilometers": "km",
    "m": "m", "metre": "m", "metres": "m", "meter": "m", "meters": "m",
    "cm": "cm", "centimetre": "cm", "centimetres": "cm", "centimeter": "cm", "centimeters": "cm",
    "mm": "mm", "millimetre": "mm", "millimetres": "mm",
    "kg": "kg", "kilogram": "kg", "kilograms": "kg",
    "g": "g", "gram": "g", "grams": "g", "gm": "g",
    "l": "l", "litre": "l", "litres": "l", "liter": "l", "liters": "l",
    "ml": "ml", "millilitre": "ml", "millilitres": "ml", "milliliter": "ml", "milliliters": "ml",
    "rs": "rs", "rupee": "rs", "rupees": "rs", "paise": "paise", "p": "paise",
    "h": "h", "hr": "h", "hrs": "h", "hour": "h", "hours": "h",
    "min": "min", "mins": "min", "minute": "min", "minutes": "min",
    "s": "s", "sec": "s", "secs": "s", "second": "s", "seconds": "s",
}
_COMPOUND_PART = re.compile(r"(\d+(?:\.\d+)?)\s*([a-z]+)")


def _compound_measure(text: str | None) -> list[tuple[Decimal, str]] | None:
    lowered = re.sub(r"\b(and)\b|[,&]", " ", (text or "").lower())
    parts = _COMPOUND_PART.findall(lowered)
    if len(parts) < 2 or _COMPOUND_PART.sub("", lowered).strip():
        return None
    out = []
    for amount, unit in parts:
        canonical = _COMPOUND_UNIT.get(unit)
        if canonical is None:
            return None
        out.append((Decimal(amount).normalize(), canonical))
    return out


def _compound_measure_matches(response: str, question: Question) -> bool:
    given = _compound_measure(response)
    if given is None:
        return False
    return any(
        (expected := _compound_measure(candidate)) is not None and expected == given
        for candidate in _candidate_answers(question)
    )


def _grade_answer_text(question: Question, response_text: str | None) -> tuple[bool | None, int | None]:
    if not question.auto_gradable:
        return None, None

    question_type = (question.question_type or "").strip()
    response = (response_text or "").strip()

    if question_type == "Single Select":
        is_correct = bool(response) and response.strip().upper() == (question.correct_answer or "").strip().upper()
    elif question_type == "Multi Select":
        given = {p.strip().upper() for p in response.split(",") if p.strip()}
        expected = {p.strip().upper() for p in (question.correct_answer or "").split(",") if p.strip()}
        is_correct = bool(given) and given == expected
    elif question_type in ("Numeric Entry", "Text Entry", "Ordering"):
        if not response:
            is_correct = False
        else:
            response_blanks = [p for p in response.split(";") if p.strip()]
            question_unit = None
            if question_type in ("Numeric Entry", "Ordering"):
                rule = marking_rule(question)
                if rule.answer_unit:
                    question_unit = rule.answer_unit
                elif rule.unit_rule == "REQUIRED":
                    question_unit = ANY_UNIT
                else:
                    question_unit = units_named_in(question.stem)
            is_correct = any(
                _blanks_match(response_blanks, [p for p in candidate.split(";") if p.strip()], question_unit)
                for candidate in _candidate_answers(question)
            ) or _compound_measure_matches(response, question)
    else:
        return None, None

    return is_correct, (question.marks if is_correct else 0)
