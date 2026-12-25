"""Made by scripts/copy_marker.py from the school version. SOURCE.json says from which
commit. Never changed here: change it there, then copy it again."""

import re
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation, localcontext


@dataclass(frozen=True)
class Unit:
    code: str
    kind: str
    factor: Decimal
    singular: str
    plural: str


def _u(code, kind, factor, singular, plural):
    return Unit(code, kind, Decimal(factor), singular, plural)


UNITS: dict[str, Unit] = {
    u.code: u
    for u in (
        _u("mm", "length", "0.001", "millimetre", "millimetres"),
        _u("cm", "length", "0.01", "centimetre", "centimetres"),
        _u("m", "length", "1", "metre", "metres"),
        _u("km", "length", "1000", "kilometre", "kilometres"),
        _u("inch", "length", "0.0254", "inch", "inches"),
        _u("mg", "mass", "0.001", "milligram", "milligrams"),
        _u("g", "mass", "1", "gram", "grams"),
        _u("kg", "mass", "1000", "kilogram", "kilograms"),
        _u("ml", "capacity", "1", "millilitre", "millilitres"),
        _u("l", "capacity", "1000", "litre", "litres"),
        _u("s", "time", "1", "second", "seconds"),
        _u("min", "time", "60", "minute", "minutes"),
        _u("h", "time", "3600", "hour", "hours"),
        _u("rupee", "money", "1", "rupee", "rupees"),
        _u("paise", "money", "0.01", "paisa", "paise"),
        _u("degree", "angle", "1", "degree", "degrees"),
        _u("mm2", "area", "0.01", "square millimetre", "square millimetres"),
        _u("cm2", "area", "1", "square centimetre", "square centimetres"),
        _u("m2", "area", "10000", "square metre", "square metres"),
        _u("percent", "percent", "1", "percent", "percent"),
        _u("celsius", "temperature", "1", "degree Celsius", "degrees Celsius"),
        _u("cm3", "volume", "1", "cubic centimetre", "cubic centimetres"),
        _u("kmh", "speed-kmh", "1", "kilometre per hour", "kilometres per hour"),
        _u("ms", "speed-ms", "1", "metre per second", "metres per second"),
        _u("day", "days", "1", "day", "days"),
        _u("year", "years", "1", "year", "years"),
    )
}
_ALIASES: dict[str, str] = {}


def _add(code: str, *spellings: str) -> None:
    for spelling in spellings:
        _ALIASES[spelling] = code


_add("mm", "mm", "millimetre", "millimetres", "millimeter", "millimeters")
_add("cm", "cm", "centimetre", "centimetres", "centimeter", "centimeters", "cms")
_add("m", "m", "metre", "metres", "meter", "meters", "mtr", "mtrs")
_add("km", "km", "kilometre", "kilometres", "kilometer", "kilometers", "kms")
_add("inch", "inch", "inches")
_add("mg", "mg", "milligram", "milligrams", "milligramme", "milligrammes")
_add("g", "g", "gm", "gms", "gram", "grams", "gramme", "grammes", "gr")
_add("kg", "kg", "kgs", "kilogram", "kilograms", "kilogramme", "kilogrammes", "kilo", "kilos")
_add("ml", "ml", "millilitre", "millilitres", "milliliter", "milliliters")
_add("l", "l", "litre", "litres", "liter", "liters", "ltr", "ltrs", "lt")
_add("s", "s", "sec", "secs", "second", "seconds")
_add("min", "min", "mins", "minute", "minutes")
_add("h", "h", "hr", "hrs", "hour", "hours")
_add("rupee", "rupee", "rupees", "rs", "inr", "₹")
_add("paise", "paise", "paisa", "p")
_add("degree", "degree", "degrees", "°", "deg")
_add("mm2", "mm²", "mm2", "mm^2", "sq mm", "square mm", "square millimetre", "square millimetres", "square millimeter", "square millimeters")
_add("cm2", "cm²", "cm2", "cm^2", "sq cm", "sqcm", "square cm", "square centimetre", "square centimetres", "square centimeter", "square centimeters")
_add("m2", "m²", "m2", "m^2", "sq m", "square m", "square metre", "square metres", "square meter", "square meters")
_add("celsius", "°c", "celsius", "degree celsius", "degrees celsius", "deg c", "℃", "degree c", "degrees c", "deg celsius", "° c")
_add("percent", "%", "percent", "per cent", "pc")
_add("cm3", "cm³", "cm3", "cm^3", "cu cm", "cucm", "cubic cm", "cubic centimetre", "cubic centimetres", "cubic centimeter", "cubic centimeters")
_add("kmh", "km/h", "kmh", "kmph", "km per hour", "kilometre per hour", "kilometres per hour", "kilometer per hour", "kilometers per hour")
_add("ms", "m/s", "mps", "m per s", "metre per second", "metres per second", "meter per second", "meters per second")
_add("day", "day", "days")
_add("year", "year", "years", "yr", "yrs")
_DASHES = str.maketrans({"−": "-", "–": "-", "—": "-", "‒": "-", "﹣": "-", "－": "-"})


def _alias_key(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace(".", " ").strip().lower()).strip()


def unit_code(text: str | None) -> str | None:
    if not text or not text.strip():
        return None
    key = _alias_key(text)
    if key in UNITS:
        return key
    return _ALIASES.get(key)


def unit_label(code: str | None, *, plural: bool = True) -> str | None:
    unit = UNITS.get(code or "")
    if unit is None:
        return None
    return unit.plural if plural else unit.singular


COMPONENTS: dict[str, tuple[str, str]] = {
    "kmh": ("km", "h"),
    "ms": ("m", "s"),
}


def rates_from(codes) -> frozenset:
    held = set(codes)
    return frozenset(rate for rate, parts in COMPONENTS.items() if held.issuperset(parts))


def spellings() -> tuple[str, ...]:
    return tuple(sorted(set(_ALIASES) | set(UNITS), key=lambda s: (-len(s), s)))


GROUPED_NUMBER = re.compile(r"[-+]?\d{1,3}(?:,\d{2,3})*(?:\.\d+)?")


def is_grouped_number(text: str) -> bool:
    return bool(GROUPED_NUMBER.fullmatch(text.strip()))


_NUMBER = r"[-+]?(?:\d[\d,]*)?(?:\.\d+)?"
_LEADING_MONEY = re.compile(r"^\s*(₹|rs\.?|inr)\s*", re.IGNORECASE)
_MEASURE = re.compile(r"^\s*(" + _NUMBER + r")\s*(.*?)\s*$")
MAX_DIGITS = 18


@dataclass(frozen=True)
class Measurement:
    number: Decimal
    unit: str | None
    written: str | None = field(default=None, compare=False)


def parse_measurement(text: str | None) -> Measurement | None:
    if text is None:
        return None
    raw = re.sub(r"^([-+])\s+(?=\d)", r"\1", text.translate(_DASHES).strip())
    if not raw:
        return None
    leading_unit = None
    money = _LEADING_MONEY.match(raw)
    if money:
        leading_unit = "rupee"
        raw = raw[money.end():]
    match = _MEASURE.match(raw)
    if not match or not re.search(r"\d", match.group(1)):
        return None
    number_text, rest = match.group(1), match.group(2)
    if "," in number_text and not is_grouped_number(number_text):
        return None
    try:
        number = Decimal(number_text.replace(",", ""))
    except InvalidOperation:
        return None
    if not number.is_finite() or len(number.as_tuple().digits) > MAX_DIGITS:
        return None
    unit = None
    written = _alias_key(rest) if rest else ""
    if written:
        unit = unit_code(rest)
        if unit is None:
            return None
    if leading_unit:
        if unit not in (None, "rupee"):
            return None
        unit = "rupee"
    return Measurement(number=number, unit=unit, written=written or None)


def convert(number: Decimal, from_code: str, to_code: str) -> Decimal | None:
    source, target = UNITS.get(from_code), UNITS.get(to_code)
    if source is None or target is None or source.kind != target.kind:
        return None
    return number * source.factor / target.factor


def round_half_up(number: Decimal, places: int) -> Decimal:
    with localcontext() as context:
        context.prec = max(28, number.adjusted() + places + 10)
        return number.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)


def numbers_match(given: Decimal, expected: Decimal, *, tolerance: Decimal | None, decimal_places: int | None) -> bool:
    try:
        if decimal_places is not None:
            given = round_half_up(given, decimal_places)
            expected = round_half_up(expected, decimal_places)
        allowed = tolerance if tolerance is not None and tolerance > 0 else Decimal(0)
        with localcontext() as context:
            context.prec = 60
            return abs(given - expected) <= allowed
    except InvalidOperation:
        return False


_READS_AS = {("m", "min"): "min"}


def reads_as(written: str | None, given_code: str | None, expected_code: str | None) -> str | None:
    return _READS_AS.get((written or "", expected_code or ""), given_code)
