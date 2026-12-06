#!/usr/bin/env python3
"""Create placeholder Auth user IDs for an isolated public-schema restore test.

This does NOT export or restore Auth credentials, identities, MFA factors, sessions,
provider configuration, or secrets. It only seeds IDs referenced by public foreign keys.
Empty public tables are valid: in that case the generated SQL contains no Auth stubs.
"""
import re
import sys
from pathlib import Path

UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
COPY_RE = re.compile(
    r'^COPY\s+(?:"?public"?)\.(?:"?([A-Za-z0-9_]+)"?)\s*\((.*?)\)\s+FROM\s+stdin;$',
    re.IGNORECASE,
)

def fail(message: str) -> None:
    raise SystemExit(f"Auth-ID seed preparation failed: {message}")

def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: prepare_msb_restore_test.py <data.sql> <output.sql>")
    source, output = map(Path, sys.argv[1:])
    if not source.is_file():
        fail("data.sql is missing")

    ids = set()
    copy_blocks = 0
    relevant_blocks = 0
    relevant_rows = 0
    in_copy = False
    index = None

    with source.open("r", encoding="utf-8", errors="strict") as stream:
        for line_number, line in enumerate(stream, 1):
            raw = line.rstrip("\r\n")
            if not in_copy:
                match = COPY_RE.match(raw)
                if not match:
                    continue
                copy_blocks += 1
                table = match.group(1).lower()
                columns = [value.strip().strip('"') for value in match.group(2).split(",")]
                key_column = "user_id" if "user_id" in columns else ("id" if table == "profiles" else None)
                index = columns.index(key_column) if key_column else None
                if index is not None:
                    relevant_blocks += 1
                in_copy = True
                continue

            if raw == r"\.":
                in_copy = False
                index = None
                continue

            if index is None:
                continue

            relevant_rows += 1
            fields = raw.split("\t")
            if index >= len(fields):
                fail(f"COPY row at line {line_number} has fewer fields than its header")
            value = fields[index]
            if value == r"\N":
                continue
            if UUID_RE.fullmatch(value):
                ids.add(value.lower())
            else:
                fail(f"non-UUID value found in an Auth reference column at line {line_number}")

    if in_copy:
        fail("unterminated COPY block in data.sql")

    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8", newline="\n") as stream:
        stream.write("-- Synthetic Auth ID stubs for isolated MSB public-data restore test only.\n")
        for value in sorted(ids):
            stream.write(f"INSERT INTO auth.users (id) VALUES ('{value}') ON CONFLICT (id) DO NOTHING;\n")

    print(
        f"Prepared {len(ids)} Auth ID stubs from {relevant_rows} public Auth-reference rows "
        f"across {relevant_blocks} COPY blocks ({copy_blocks} total COPY blocks)."
    )
    if relevant_rows == 0:
        print("No public Auth references were present in the backup data; empty Auth seed is valid.")

if __name__ == "__main__":
    main()
