"""The words a parent says yes or no to. Each version is a file beside this one.

**A file that has gone live is never changed again:** it is what a parent agreed
to (D3). New words are a new file, and CURRENT names it. A test holds every old
file to the letter.
"""

import json
from pathlib import Path
from typing import Any

CURRENT = "draft-1"


def read(version: str) -> dict[str, Any]:
    return json.loads((Path(__file__).parent / f"{version}.json").read_text(encoding="utf-8"))


NOW = read(CURRENT)
