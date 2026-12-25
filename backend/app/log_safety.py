"""Keeps what a family wrote out of the log (D1).

The school version took the failing row out of a database error's text, by its
shape (A-038). Those shapes are kept here for lines that other code logs. An
error of ours goes further: its message is not logged at all, only its kind, our
own lines, and the rule that was broken. That is what a fault is found with.
"""

import logging
import re
import traceback

LOGGER = "krama_home"

# Lines a driver adds that carry the row. Each is dropped whole, and only its own
# line: a wider pattern once ate the half of the traceback that named our code.
_DROP_LINE = re.compile(r"^\s*(?:DETAIL|HINT|CONTEXT|LINE \d+)\s*:|^\s*Failing row contains", re.IGNORECASE)
# These open a block that can run over several lines and ends on one closing "]".
_BLOCK_START = re.compile(r"^\s*\[(?:SQL|parameters|cached since)", re.IGNORECASE)
_KEY_VALUES = re.compile(r"Key \(([^)]*)\)=\([^)]*\)")


def scrub_row_values(text: str) -> str:
    out, in_block = [], False
    for line in text.splitlines():
        if in_block:
            in_block = not line.rstrip().endswith("]")
            continue
        if _BLOCK_START.match(line):
            in_block = not line.rstrip().endswith("]")
            continue
        if _DROP_LINE.match(line):
            continue
        out.append(_KEY_VALUES.sub(r"Key (\1)=(value hidden)", line))
    return "\n".join(out).strip()


def what_broke(error: BaseException) -> str:
    """The kind of each error, where it happened, and for a database error its
    code and the rule that was broken. Never the message: that is a list of what
    may be said, because anything else can hold what a child typed (T11)."""
    parts: list[str] = []
    seen: set[int] = set()
    at: BaseException | None = error
    while at is not None and id(at) not in seen:
        seen.add(id(at))
        name = type(at).__name__
        about = getattr(at, "diag", None)
        if about is not None:
            table = ".".join(x for x in (about.table_name, about.column_name) if x)
            name += f" ({', '.join(x for x in (about.sqlstate, about.constraint_name, table) if x)})"
        parts.append("".join(traceback.format_tb(at.__traceback__)) + name)
        at = at.__cause__ or at.__context__
    return "\nwhich came after:\n".join(parts)


class RowValueFilter(logging.Filter):
    """Logging writes a traceback once and keeps it in `exc_text`. This writes it
    first, without anybody's words, so every handler uses the clean one."""

    def filter(self, record: logging.LogRecord) -> bool:
        if record.exc_info and record.exc_info[1]:
            record.exc_text = what_broke(record.exc_info[1])
        elif record.exc_text:
            record.exc_text = scrub_row_values(record.exc_text)
        try:
            said = record.getMessage()
        except Exception:  # noqa: BLE001 -- a broken format string is not this filter's business
            return True
        clean = scrub_row_values(said)
        if clean != said.strip():
            record.msg, record.args = clean, ()
        return True


def protect_logs() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    # A filter on a logger never sees its children's lines, so each is named.
    # uvicorn writes a crash of its own accord, on uvicorn.error.
    for name in (LOGGER, "uvicorn.error", "alembic.runtime.migration"):
        target = logging.getLogger(name)
        if not any(isinstance(f, RowValueFilter) for f in target.filters):
            target.addFilter(RowValueFilter())
