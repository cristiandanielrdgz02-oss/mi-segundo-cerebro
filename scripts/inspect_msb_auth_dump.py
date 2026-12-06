#!/usr/bin/env python3
"""Count Auth COPY rows from stdin without persisting or printing user data.

The caller must pipe the output of a read-only database dump directly into this
script. Only table names and row counts are emitted.
"""
import re
import sys

COPY_RE = re.compile(
    r'^COPY\s+(?:"?auth"?)\.(?:"?([A-Za-z0-9_]+)"?)\s*\(.*\)\s+FROM\s+stdin;$',
    re.IGNORECASE,
)
REQUIRED = {"users", "identities"}

def main() -> None:
    counts = {}
    active_table = None
    for line_number, line in enumerate(sys.stdin, 1):
        raw = line.rstrip("\r\n")
        if active_table is None:
            match = COPY_RE.match(raw)
            if match:
                active_table = match.group(1).lower()
                counts.setdefault(active_table, 0)
            continue
        if raw == r"\.":
            active_table = None
            continue
        counts[active_table] += 1

    if active_table is not None:
        raise SystemExit("Auth dump probe failed: unterminated COPY block")
    missing = REQUIRED - counts.keys()
    if missing:
        raise SystemExit("Auth dump probe failed: required Auth tables were not exported")
    for table in sorted(REQUIRED):
        print(f"Auth export probe: auth.{table} rows={counts[table]}")
    print("Auth export probe: PASS (data streamed; no rows or credentials printed)")

if __name__ == "__main__":
    main()
