#!/usr/bin/env python3
"""Prepare a disposable restore test for Auth users and identities.

The input is a sensitive Auth COPY dump. Only users and identities are restored
into text-only temporary tables; no row values are printed. This is not a full
Supabase Auth service restore.
"""
import re
import sys
from pathlib import Path

COPY_RE = re.compile(
    r'^COPY\s+(?:"?auth"?)\.(?:"?([A-Za-z0-9_]+)"?)\s*\((.*?)\)\s+FROM\s+stdin;$',
    re.IGNORECASE,
)
TARGETS = ("users", "identities")
IDENTIFIER_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")

def fail(message: str) -> None:
    raise SystemExit(f"Auth restore test failed: {message}")

def quote_identifier(value: str) -> str:
    if not IDENTIFIER_RE.fullmatch(value):
        fail("Auth dump contains an unexpected column identifier")
    return '"' + value + '"'

def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: restore_msb_auth_test.py <auth-data.sql> <output.sql>")
    source, output = map(Path, sys.argv[1:])
    if not source.is_file():
        fail("auth-data.sql is missing")

    blocks = {}
    active = None
    with source.open("r", encoding="utf-8", errors="strict") as stream:
        for line in stream:
            raw = line.rstrip("\r\n")
            if active is None:
                match = COPY_RE.match(raw)
                if not match:
                    continue
                table = match.group(1).lower()
                if table not in TARGETS:
                    active = ("skip", None)
                    continue
                if table in blocks:
                    fail(f"duplicate COPY block for auth.{table}")
                columns = [part.strip().strip('"') for part in match.group(2).split(",")]
                if not columns or len(columns) != len(set(columns)):
                    fail(f"invalid column list for auth.{table}")
                for column in columns:
                    quote_identifier(column)
                if "id" not in columns:
                    fail(f"auth.{table} dump has no id column")
                if table == "identities" and "user_id" not in columns:
                    fail("auth.identities dump has no user_id column")
                blocks[table] = {"columns": columns, "rows": []}
                active = ("capture", table)
                continue

            mode, table = active
            if raw == r"\.":
                active = None
                continue
            if mode == "capture":
                blocks[table]["rows"].append(raw)

    if active is not None:
        fail("unterminated COPY block in auth-data.sql")
    missing = set(TARGETS) - blocks.keys()
    if missing:
        fail("Auth dump does not include both users and identities")

    users = blocks["users"]
    identities = blocks["identities"]
    user_columns = ", ".join(quote_identifier(c) for c in users["columns"])
    identity_columns = ", ".join(quote_identifier(c) for c in identities["columns"])
    user_defs = ", ".join(
        f"{quote_identifier(c)} text" + (" PRIMARY KEY" if c == "id" else "")
        for c in users["columns"]
    )
    identity_defs = ", ".join(
        f"{quote_identifier(c)} text" +
        (" PRIMARY KEY" if c == "id" else " NOT NULL" if c == "user_id" else "")
        for c in identities["columns"]
    )

    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8", newline="\n") as stream:
        stream.write("CREATE SCHEMA auth;\n")
        stream.write(f"CREATE TABLE auth.users ({user_defs});\n")
        stream.write(
            f"CREATE TABLE auth.identities ({identity_defs}, "
            "CONSTRAINT identities_user_id_restore_fk FOREIGN KEY (user_id) REFERENCES auth.users(id));\n"
        )
        stream.write(f"COPY auth.users ({user_columns}) FROM stdin;\n")
        for row in users["rows"]:
            stream.write(row + "\n")
        stream.write(r"\." + "\n")
        stream.write(f"COPY auth.identities ({identity_columns}) FROM stdin;\n")
        for row in identities["rows"]:
            stream.write(row + "\n")
        stream.write(r"\." + "\n")
        stream.write(
            "DO $$ DECLARE u bigint; i bigint; BEGIN "
            "SELECT count(*) INTO u FROM auth.users; "
            "SELECT count(*) INTO i FROM auth.identities; "
            f"IF u <> {len(users['rows'])} OR i <> {len(identities['rows'])} THEN "
            "RAISE EXCEPTION 'Auth restored row counts do not match dump'; END IF; "
            "RAISE NOTICE 'Auth users/identities restore PASS: users=%, identities=%', u, i; "
            "END $$;\n"
        )

    print(
        f"Prepared disposable Auth restore: users={len(users['rows'])}, "
        f"identities={len(identities['rows'])}; row values withheld."
    )

if __name__ == "__main__":
    main()
