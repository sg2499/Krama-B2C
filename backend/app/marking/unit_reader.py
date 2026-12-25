"""Made by scripts/copy_marker.py from the school version. SOURCE.json says from which
commit. Never changed here: change it there, then copy it again."""

import re

from app.marking.units import unit_code

_UNIT = r"(square\s+(?:centi|milli)?met(?:re|er)s?|sq\.?\s*(?:cm|m|mm)|cm²|m²|mm²|cm2|m2|mm2|[a-zA-Z]+)"
_ADJ = r"(?:(?:more|fewer|complete|whole|full|total|extra|equal|exact)\s+)*"
_FOLLOWS_A_UNIT = {
    "", "are", "is", "was", "were", "be", "been", "does", "do", "did", "has", "have", "had", "must", "should",
    "can", "could", "will", "would", "may", "might", "longer", "shorter", "farther", "further", "higher", "lower",
    "heavier", "lighter", "more", "less", "fewer", "remain", "remains", "remained", "pass", "passes", "passed",
    "elapse", "elapsed", "of", "in", "take", "takes", "took", "after", "before", "past", "altogether", "there",
    "it", "this", "that", "make", "makes", "spent", "until", "from", "since", "between", "to", "left", "apart",
    "away", "long", "old", "using",
}
_TOO_SHORT = {"m", "s", "h", "l", "g", "p"}
_INSTRUCTION = re.compile(r"^(?:give|answer|write|express|round|convert|find|state|record)\b", re.I)
_COUNT = "COUNT"
_TIME_WORD = r"(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?)\b"
_RATE = re.compile(
    r"\b(?:each|every|per)\s+" + _TIME_WORD
    + r"|(?<!half )(?<!quarter )(?<!\bin )(?<!\bof )(?<!\bfor )\ban?\s+" + _TIME_WORD,
    re.I,
)
_UNCLEAR = "UNCLEAR"


def _strip_title(stem: str) -> str:
    return re.sub(r"^.*?(?:practice variation \d+|case study[^:]*):\s*", "", stem.strip(), flags=re.I)


def _sentences(stem: str) -> list[str]:
    text = _strip_title(stem)
    text = re.sub(r"\b(a|p)\.m\.", r"\1m", text, flags=re.I)
    text = re.sub(r"\b(rs|approx|no|sq|hr|hrs|min|mins|sec|secs|kg|km|cm|mm)\.", r"\1", text, flags=re.I)
    return [p.strip() for p in re.split(r"(?<=[.?!])\s+", text) if p.strip()]


def _code(text: str) -> str | None:
    code = unit_code(text)
    if code is None:
        return None
    return _UNCLEAR if text.strip().lower().rstrip(".") in _TOO_SHORT else code


def _read(sentence: str) -> str | None:
    for m in re.finditer(r"\bin\s+(?:total\s+|whole\s+)?" + _UNIT + r"\s*(?:[?.!]?\s*$|,)", sentence, re.I):
        code = _code(m.group(1))
        if code:
            return code
    m = re.search(r"\bhow many\s+" + _ADJ + r"(square\s+)?([\w²-]+)(?:\s*(/|[\w-]+))?", sentence, re.I)
    if m:
        word, following = m.group(2), (m.group(3) or "").lower()
        if "-" in word or word[0].isdigit():
            return _COUNT
        code = _code(("square " if m.group(1) else "") + word)
        if code is None:
            return _COUNT
        if following not in _FOLLOWS_A_UNIT:
            return _COUNT
        rest = sentence[m.end(2):]
        if re.match(r"\s*(?:,|and\b|or\b)", rest, re.I):
            return _UNCLEAR
        if _RATE.search(sentence):
            return _UNCLEAR
        return code
    m = re.search(r"\bin\s+" + _UNIT + r"\s+between\b", sentence, re.I)
    if m and _code(m.group(1)):
        return _code(m.group(1))
    m = re.search(r"\bto\s+(?:total\s+)?" + _UNIT + r"\s*[?.]?\s*$", sentence, re.I)
    if m and _code(m.group(1)) and re.search(r"\b(?:convert|change|express|write)\b", sentence, re.I):
        return _code(m.group(1))
    m = re.search(r"\b(?:find|what is)\s+(?:the\s+)?" + _UNIT + r"\s+(?:per|for)\b", sentence, re.I)
    if m and _code(m.group(1)):
        return _code(m.group(1))
    return None


def answer_unit_from_question(stem: str | None) -> str | None:
    if not stem or not stem.strip():
        return None
    sentences = _sentences(stem)
    if not sentences:
        return None
    asks = [p for p in sentences if p.endswith("?")]
    asking = asks[-1] if asks else sentences[-1]
    found = set()
    for sentence in sentences:
        if sentence is not asking and not _INSTRUCTION.match(sentence):
            continue
        read = _read(sentence)
        if read == _COUNT and sentence is asking:
            return None
        if read == _UNCLEAR:
            return None
        if read and read != _COUNT:
            found.add(read)
    return found.pop() if len(found) == 1 else None
