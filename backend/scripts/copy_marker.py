"""Copies the school version's marking into app/marking, by script and never by hand.

Both products mark an answer the same way (M1), so the code is the same code. The
two repositories share nothing else, and nothing is ever written to the school's.

    python scripts/copy_marker.py copy <a clone of the school version> <commit>
    python scripts/copy_marker.py compare

"copy" reads that commit, never the working files, and writes app/marking.
"compare" reads what the school version has on GitHub now and names each piece that
differs from ours. It warns and never fails, because a change there is not a fault here.

The code lines are the school's own, letter for letter. Comments are left behind:
they speak of the school version's people and questions. Read them there.
"""

import argparse
import ast
import hashlib
import io
import json
import re
import subprocess
import sys
import tokenize
import urllib.request
from pathlib import Path

OURS = Path(__file__).resolve().parent.parent / "app" / "marking"
SOURCE = OURS / "SOURCE.json"
REPOSITORY = "sg2499/School_Enrichment_Platform"
SERVICES = "backend/app/services/"

# What Krama Home asks the school's marker for. Whatever these need comes with them.
WANTED = (
    "grade_answer_detail",
    "answer_is_blank",
    "answer_instruction",
    "answer_blanks",
    "answer_blank_labels",
    "answer_needs_unit",
    "answer_unit_label",
)

# All that the copied code may take from outside itself: what the school writes, and
# what we write instead. Anything else stops the copy, so the database, a web
# framework or a rule about teachers can't come along unseen.
OUTSIDE = {
    "from __future__ import annotations": "from __future__ import annotations",
    "import json": "import json",
    "import math": "import math",
    "import re": "import re",
    "from dataclasses import dataclass": "from dataclasses import dataclass",
    "from dataclasses import field": "from dataclasses import field",
    "from decimal import Decimal": "from decimal import Decimal",
    "from decimal import InvalidOperation": "from decimal import InvalidOperation",
    "from decimal import ROUND_HALF_UP": "from decimal import ROUND_HALF_UP",
    "from decimal import localcontext": "from decimal import localcontext",
    "from html import escape": "from html import escape",
    "from app.models import Question": "from app.marking.question import Question",
    "from app.services import units": "from app.marking import units",
    "from app.services.units import unit_code": "from app.marking.units import unit_code",
    "from app.services.unit_reader import answer_unit_from_question": (
        "from app.marking.unit_reader import answer_unit_from_question"
    ),
}

# Our file, the school's, and what is taken from it. None is all of it.
FILES = (
    ("marker.py", "learning_service.py", WANTED),
    ("units.py", "units.py", None),
    ("unit_reader.py", "unit_reader.py", None),
    ("figures.py", "figures.py", None),
)

TOP = '''"""Made by scripts/copy_marker.py from the school version. SOURCE.json says from which
commit. Never changed here: change it there, then copy it again."""
'''


class CantCopy(Exception):
    """The school's file holds something this script was not told about."""


def without_comments(source: str) -> str:
    """The same code with no comment and no docstring."""
    lines = source.splitlines()
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            row, column = token.start
            lines[row - 1] = lines[row - 1][:column].rstrip() or None
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef):
            continue
        if ast.get_docstring(node, clean=False) is None:
            continue
        words = node.body[0]
        lines[words.lineno - 1 : words.end_lineno] = [None] * (words.end_lineno - words.lineno + 1)
        if len(node.body) == 1 and not isinstance(node, ast.Module):
            lines[words.lineno - 1] = " " * words.col_offset + "pass"
    return "\n".join(line for line in lines if line is not None) + "\n"


def meaning(source: str) -> str:
    """The code as Python understands it, with docstrings out."""
    tree = ast.parse(source)
    for node in ast.walk(tree):
        if isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef) and (
            ast.get_docstring(node, clean=False) is not None
        ):
            node.body = node.body[1:] or [ast.Pass()]
    return ast.dump(tree)


def brought_by(node: ast.Import | ast.ImportFrom) -> dict[str, str]:
    """Each name an import line brings, and that name's own line."""
    module = "" if isinstance(node, ast.Import) else f"from {'.' * node.level}{node.module or ''} "
    return {
        one.asname or one.name: f"{module}import {one.name}" + (f" as {one.asname}" if one.asname else "")
        for one in node.names
    }


def pieces_of(source: str) -> tuple[dict[str, str], dict[str, str]]:
    """The pieces of a file by name, in its own order, and what it takes from
    outside: each name, and the line that brings it."""
    lines, pieces, outside = source.splitlines(), {}, {}
    for node in ast.parse(source).body:
        first = min([node.lineno, *(d.lineno for d in getattr(node, "decorator_list", []))])
        text = "\n".join(lines[first - 1 : node.end_lineno])
        match node:
            case ast.Import() | ast.ImportFrom():
                outside |= brought_by(node)
                continue
            case ast.FunctionDef() | ast.AsyncFunctionDef() | ast.ClassDef():
                name = node.name
            case ast.Assign(targets=[ast.Name(id=name)]) | ast.AnnAssign(target=ast.Name(id=name)):
                pass
            case ast.Assign(targets=[ast.Tuple(elts=several)]) if all(isinstance(one, ast.Name) for one in several):
                name = ", ".join(one.id for one in several)
            case ast.Expr(value=ast.Constant(value=str())):
                continue
            case ast.Expr(value=ast.Call()):
                name = text.splitlines()[0][:40]
            case _:
                raise CantCopy(f"line {node.lineno}: {text.splitlines()[0][:60]!r} is a kind of line it doesn't know")
        if name in pieces:
            raise CantCopy(f"line {node.lineno}: {name!r} is there twice")
        pieces[name] = without_comments(text).strip("\n")
        if meaning(pieces[name]) != meaning(text):
            raise CantCopy(f"{name!r} means something else without its comments")
    return pieces, outside


def names_in(piece: str) -> set[str]:
    return {node.id for node in ast.walk(ast.parse(piece)) if isinstance(node, ast.Name)}


def needed(pieces: dict[str, str], wanted: tuple[str, ...]) -> dict[str, str]:
    """The wanted pieces and everything they rest on, in the school's own order."""
    # One line can give several names: "LEAST, MOST = 1, 5".
    where = {one: name for name in pieces for one in name.split(", ")}
    got, still = set(), list(wanted)
    while still:
        asked = still.pop()
        if asked not in where:
            raise CantCopy(f"{asked!r} is not there any more")
        name = where[asked]
        if name not in got:
            got.add(name)
            still += names_in(pieces[name]) & where.keys()
    return {name: piece for name, piece in pieces.items() if name in got}


def our_file(source: str, wanted: tuple[str, ...] | None) -> tuple[str, dict[str, str]]:
    """Our copy of one of the school's files, and its pieces."""
    pieces, outside = pieces_of(source)
    if wanted:
        pieces = needed(pieces, wanted)
    used = set().union(*map(names_in, pieces.values())) & outside.keys()
    if "annotations" in outside:
        used.add("annotations")
    # A function can bring something in for itself, in the middle of its own lines.
    # That line is copied as it stands, so it has to read the same here as there.
    inside = {
        line
        for piece in pieces.values()
        for node in ast.walk(ast.parse(piece))
        if isinstance(node, ast.Import | ast.ImportFrom)
        for line in brought_by(node).values()
    }
    refused = {line for line in {outside[name] for name in used} if line not in OUTSIDE}
    refused |= {line for line in inside if OUTSIDE.get(line) != line}
    if refused:
        raise CantCopy(f"it now needs {min(refused)!r}, which is not on the list of what may come along")
    return TOP + "\n" + imports({OUTSIDE[outside[name]] for name in used}) + laid_out(pieces), pieces


def imports(lines: set[str]) -> str:
    """The import lines as our own checks want them: ours last, one line for a module."""
    whole = sorted(line for line in lines if line.startswith("import "))
    parts: dict[str, set[str]] = {}
    for line in lines - set(whole):
        module, name = re.fullmatch(r"from (\S+) import (\w+)", line).groups()
        parts.setdefault(module, set()).add(name)

    def lines_for(modules: list[str]) -> list[str]:
        def constants_first(name: str) -> tuple[bool, bool, str]:
            return not name.isupper(), not name[0].isupper(), name

        return [f"from {m} import {', '.join(sorted(parts[m], key=constants_first))}" for m in sorted(modules)]

    future = lines_for([m for m in parts if m == "__future__"])
    theirs = whole + lines_for([m for m in parts if m != "__future__" and not m.startswith("app.")])
    ours = lines_for([m for m in parts if m.startswith("app.")])
    return "\n\n".join("\n".join(group) for group in (future, theirs, ours) if group) + "\n"


def laid_out(pieces: dict[str, str]) -> str:
    """The pieces one after another, with room around a function or a class."""
    text, before = "", False
    for piece in pieces.values():
        big = piece.startswith(("def ", "class ", "@", "async "))
        text += ("\n\n" if big or before else "" if text else "\n") + piece + "\n"
        before = big
    return text


def mark_of(text: str) -> str:
    """A fingerprint of the letters themselves. ast.dump would not do: it is written
    differently from one version of Python to the next."""
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def copy(read) -> tuple[dict[str, str], dict[str, dict]]:
    """Our files, and what SOURCE.json says of each."""
    written, said = {}, {}
    for ours, school, wanted in FILES:
        try:
            text, pieces = our_file(read(SERVICES + school), wanted)
        except CantCopy as why:
            raise CantCopy(f"{school}: {why}") from None
        written[ours] = text
        said[ours] = {
            "from": SERVICES + school,
            "file": mark_of(text),
            "pieces": {name: mark_of(piece) for name, piece in pieces.items()},
        }
    return written, said


def run_copy(clone: str, commit: str) -> None:
    def git(*what: str) -> str:
        return subprocess.run(
            ["git", "-C", clone, *what], check=True, capture_output=True, text=True, encoding="utf-8"
        ).stdout

    commit = git("rev-parse", "--verify", f"{commit}^{{commit}}").strip()
    written, said = copy(lambda path: git("show", f"{commit}:{path}"))
    for name, text in written.items():
        (OURS / name).write_text(text, encoding="utf-8", newline="\n")
    SOURCE.write_text(
        json.dumps({"repository": REPOSITORY, "commit": commit, "files": said}, indent=1) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    for name, facts in said.items():
        print(f"{name}: {len(facts['pieces'])} pieces, {len(written[name].splitlines())} lines")


def from_github(path: str) -> str:
    address = f"https://raw.githubusercontent.com/{REPOSITORY}/main/{path}"
    with urllib.request.urlopen(address, timeout=20) as answer:
        return answer.read().decode("utf-8")


def differences(ours: dict[str, dict], theirs: dict[str, dict]) -> list[str]:
    found = []
    for file in ours:
        here, there = ours[file]["pieces"], theirs[file]["pieces"]
        found += [f"{file}: {name} was changed there" for name in here if name in there and here[name] != there[name]]
        found += [f"{file}: {name} is not used there any more" for name in here if name not in there]
        found += [f"{file}: {name} is new there" for name in there if name not in here]
        if list(here) != list(there) and set(here) == set(there):
            found.append(f"{file}: the same pieces stand in another order there")
    return found


def run_compare(read=from_github) -> None:
    """Always ends well. What it finds, or that it couldn't look, is a warning."""
    try:
        source = json.loads(SOURCE.read_text(encoding="utf-8"))
        found = differences(source["files"], copy(read)[1])
    except Exception as why:  # noqa: BLE001  A school file that moved must not stop a ship of ours.
        print(f"::warning title=Marking::Could not compare with the school version. {type(why).__name__}: {why}")
        return
    if not found:
        print(f"The marking is the same as the school version's on GitHub now. Copied from {source['commit'][:7]}.")
    for line in found:
        print(f"::warning title=Marking differs from the school version::{line}")


if __name__ == "__main__":
    asked = argparse.ArgumentParser(description="The school version's marking, copied by script.")
    how = asked.add_subparsers(dest="how", required=True)
    one = how.add_parser("copy", help="write app/marking from a commit of the school version")
    one.add_argument("clone")
    one.add_argument("commit")
    how.add_parser("compare", help="say what differs from the school version on GitHub now")
    given = asked.parse_args()
    try:
        run_compare() if given.how == "compare" else run_copy(given.clone, given.commit)
    except CantCopy as why:
        sys.exit(f"Nothing was written. {why}")
