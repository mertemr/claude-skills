#!/usr/bin/env python3
"""List what one coverage run reached and a later one did not. Used by craft:tidy.

    lost_coverage.py BEFORE AFTER

Both are coverage.py data files of the same source, so line numbers match. Needs `coverage`; run it with the
project's interpreter. With branch coverage it compares branches, else lines. When BEFORE was recorded with
`--cov-context=test`, each loss names the tests that used to reach it. Exits 1 when something was lost.
"""

from __future__ import annotations

import sys
from pathlib import Path

NAMES_SHOWN = 3


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0].startswith("-"):
        print(__doc__)
        return 0 if argv and argv[0] in {"-h", "--help"} else 2
    from coverage import CoverageData

    runs = []
    for name in argv:
        if not Path(name).is_file():
            print(f"no such file: {name}")
            return 2
        data = CoverageData(basename=name)
        data.read()
        runs.append(data)
    before, after = runs
    if before.has_arcs() != after.has_arcs():
        print("one run has branch coverage and the other has not: record both the same way")
        return 2

    def reached(data: CoverageData, file: str) -> set[tuple[int, int]]:
        if data.has_arcs():
            return set(data.arcs(file) or [])
        return {(line, line) for line in data.lines(file) or []}

    total = lost = 0
    for file in sorted(before.measured_files()):
        old = reached(before, file)
        total += len(old)
        gone = sorted(old - reached(after, file))
        lost += len(gone)
        contexts = before.contexts_by_lineno(file) if gone else {}
        for start, end in gone:
            tests = sorted({c.split("|")[0] for c in contexts.get(abs(start), []) if c})
            more = f" and {len(tests) - NAMES_SHOWN} more" if len(tests) > NAMES_SHOWN else ""
            line = f"{file}:{abs(start)}" + (f" -> {end}" if before.has_arcs() else "")
            print(line + (f"  (line reached by {', '.join(tests[:NAMES_SHOWN])}{more})" if tests else ""))
    print(f"{lost} of {total} {'branches' if before.has_arcs() else 'lines'} lost")
    return 1 if lost else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
