#!/usr/bin/env python3
"""Create placeholder Auth user IDs for an isolated public-schema restore test.

This does NOT export or restore Auth credentials, identities, MFA factors, sessions,
provider configuration, or secrets. It only seeds IDs needed by public foreign keys.
"""
import re
import sys
from pathlib import Path

UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
COPY_RE = re.compile(r'^COPY\s+public\.([A-Za-z0-9_"]+)\s*\((.*?)\)\s+FROM stdin;$')

def fail(message: str) -> None:
    raise SystemExit(f"Auth-ID seed preparation failed: {message}")

def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: prepare_msb_restore_test.py <data.sql> <output.sql>")
    source, output = map(Path, sys.argv[1:])
    if not source.is_file():
        fail("data.sql is missing")
    ids = set()
    in_copy = False
    index = None
    with source.open("r", encoding="utf-8", errors="strict") as stream:
        for line in stream:
            if not in_copy:
                match = COPY_RE.match(line.rstrip("\r\n"))
                if not match:
                    continue
                table = match.group(1).replace('"', "")
                columns = [value.strip().strip('"') for value in match.group(2).split(",")]
                key_column = "user_id" if "user_id" in columns else ("id" if table == "profiles" else None)
                if key_column is None:
                    in_copy = True
                    index = None
                else:
                    in_copy = True
                    index = columns.index(key_column)
                continue
            if line.rstrip("\r\n") == r"\.":
                in_copy = False
                index = None
                continue
            if index is None:
                continue
            fields = line.rstrip("\r\n").split("\t")
            if index >= len(fields):
                fail("COPY row has fewer fields than its header")
            value = fields[index]
            if UUID_RE.fullmatch(value):
                ids.add(value.lower())
    if not ids:
        fail("no Auth user IDs were found in public data COPY rows")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8", newline="\n") as stream:
        stream.write("-- Synthetic Auth ID stubs for isolated MSB public-data restore test only.\n")
        for value in sorted(ids):
            stream.write(f"INSERT INTO auth.users (id) VALUES ('{value}') ON CONFLICT (id) DO NOTHING;\n")
    print(f"Prepared {len(ids)} Auth ID stubs for isolated restore (no credentials or PII).")

if __name__ == "__main__":
    main()
