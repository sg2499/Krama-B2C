"""What the marker needs to know about a question, and nothing else about it."""

from dataclasses import dataclass


@dataclass(frozen=True, kw_only=True)
class Question:
    question_type: str
    stem: str | None
    correct_answer: str
    marks: int
    # No default: a question nobody has said this of is not marked at all (M6).
    auto_gradable: bool
    accepted_variants: str | None = None
    response_format: str | None = None
    answer_unit: str | None = None
    unit_rule: str | None = None
    allow_unit_conversion: bool | None = None
    numeric_tolerance: str | None = None
    decimal_places: int | None = None
    unit_mark: int | None = None
    # A drawing, as a small description in JSON. The marker never reads it.
    figure: str | None = None
