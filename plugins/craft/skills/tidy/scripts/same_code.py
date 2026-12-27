#!/usr/bin/env python3
"""Show that a change touched only comments and docstrings. Used by craft:tidy.

    same_code.py BASE              the working tree against BASE
    same_code.py BASE HEAD         one commit against another

Run it inside the repository. For each changed Python file it compares the syntax tree without docstrings, and
the linter, type checker, formatter and coverage directives with their place in the code. Other files are
listed as not checked. Exits 1 when a Python file differs, was added, removed or renamed, or cannot be parsed.
"""

from __future__ import annotations

import ast
import io
import re
import subprocess
import sys
import tokenize
from pathlib import Path

DIRECTIVE = re.compile(
    r"noqa(?::\s*[A-Z]+[0-9]+(?:[,\s]+[A-Z]+[0-9]+)*)?"
    r"|(?:type|ty|pyright|mypy):\s*[\w-]+(?:\[[^\]]*\])?"
    r"|pragma:\s*no\s*(?:cover|branch)"
    r"|(?:fmt|yapf|isort|ruff|pylint):\s*[\w-]+(?:=[\w,\s-]+)?"
    r"|nosec\b(?:\s+B\d+)?"
)
DOCUMENTED = (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
# Docstrings come and go with their string, newline and indentation tokens, so directives are placed by the rest.
PLACELESS = {
    tokenize.COMMENT, tokenize.NL, tokenize.NEWLINE, tokenize.STRING, tokenize.INDENT, tokenize.DEDENT,
}  # fmt: skip


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout


def code(source: bytes) -> str:
    tree = ast.parse(source)
    for node in ast.walk(tree):
        if isinstance(node, DOCUMENTED) and ast.get_docstring(node, clean=False) is not None:
            node.body = node.body[1:] or [ast.Pass()]
    return ast.dump(tree)


def directives(source: bytes) -> list[tuple[int, str]]:
    found, place = [], 0
    for token in tokenize.tokenize(io.BytesIO(source).readline):
        if token.type == tokenize.COMMENT:
            found += [(place, " ".join(m.split())) for m in DIRECTIVE.findall(token.string)]
        elif token.type not in PLACELESS:
            place += 1
    return found


def main(argv: list[str]) -> int:
    if not 1 <= len(argv) <= 2 or argv[0].startswith("-"):
        print(__doc__)
        return 0 if argv and argv[0] in {"-h", "--help"} else 2
    base, head = argv[0], argv[1] if len(argv) == 2 else None
    root = Path(git("rev-parse", "--show-toplevel").decode().strip())
    changed = git("-C", str(root), "diff", "--name-status", "--no-renames", "-z", base, *([head] if head else []))
    fields = changed.decode().split("\0")[:-1]
    entries = list(zip(fields[::2], fields[1::2], strict=True))
    if head is None:
        new = git("-C", str(root), "ls-files", "--others", "--exclude-standard", "-z").decode().split("\0")[:-1]
        entries += [("A", name) for name in new]

    same, differs, unchecked = 0, [], []
    for status, name in entries:
        if not name.endswith((".py", ".pyi")):
            unchecked.append(name)
            continue
        if status != "M":
            differs.append(f"{name}: {'added' if status == 'A' else 'removed' if status == 'D' else status}")
            continue
        old = git("show", f"{base}:{name}")
        now = git("show", f"{head}:{name}") if head else (root / name).read_bytes()
        try:
            if code(old) != code(now):
                differs.append(f"{name}: code")
            elif directives(old) != directives(now):
                differs.append(f"{name}: directives")
            else:
                same += 1
        except (SyntaxError, tokenize.TokenError) as error:
            differs.append(f"{name}: {error}")

    print(f"{same} Python files changed in comments and docstrings only")
    for line in differs:
        print(f"DIFFERS      {line}")
    for name in unchecked:
        print(f"not checked  {name}")
    return 1 if differs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
