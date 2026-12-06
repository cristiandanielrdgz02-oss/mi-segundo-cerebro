#!/usr/bin/env python3
"""Restore private Storage backup objects into a disposable filesystem mirror.

This validates binary recoverability from the encrypted archive. It deliberately
does not connect to or mutate the production Supabase Storage API.
"""
import hashlib
import json
import shutil
import sys
from pathlib import Path, PurePosixPath

EXPECTED_BUCKETS = {"msb-files", "voice-recordings"}

def fail(message: str) -> None:
    raise SystemExit(f"Storage restore test failed: {message}")

def digest(path: Path) -> str:
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()

def safe_object_path(raw: object) -> PurePosixPath:
    if not isinstance(raw, str) or not raw:
        fail("manifest contains an invalid object path")
    rel = PurePosixPath(raw)
    if rel.is_absolute() or any(part in ("", ".", "..") for part in raw.split("/")):
        fail("manifest contains an unsafe object path")
    return rel

def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: restore_msb_storage_test.py <backup-root> <empty-destination>")
    backup = Path(sys.argv[1]).resolve()
    destination = Path(sys.argv[2]).resolve()
    manifest_path = backup / "storage" / "storage-manifest.json"
    if not manifest_path.is_file():
        fail("storage-manifest.json is missing")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    configured = {item.get("name"): item for item in manifest.get("bucket_configuration", [])}
    listed = {item.get("name"): item for item in manifest.get("buckets", [])}
    if set(configured) != EXPECTED_BUCKETS or set(listed) != EXPECTED_BUCKETS:
        fail("manifest must contain exactly the two expected buckets")
    if any(configured[name].get("public") is not False for name in EXPECTED_BUCKETS):
        fail("a bucket is not recorded as private")
    if destination.exists():
        if not destination.is_dir() or any(destination.iterdir()):
            fail("destination must be absent or an empty directory")
    else:
        destination.mkdir(parents=True)

    total_objects = 0
    total_bytes = 0
    for bucket in sorted(EXPECTED_BUCKETS):
        source_root = (backup / "storage" / bucket).resolve()
        target_root = (destination / bucket).resolve()
        target_root.mkdir(parents=True, exist_ok=True)
        objects = listed[bucket].get("objects")
        if not isinstance(objects, list) or listed[bucket].get("object_count") != len(objects):
            fail(f"{bucket} object count differs from its manifest")
        expected = set()
        bucket_bytes = 0
        for item in objects:
            rel = safe_object_path(item.get("path"))
            raw = rel.as_posix()
            if raw in expected:
                fail(f"{bucket} manifest contains a duplicate path")
            expected.add(raw)
            source = source_root.joinpath(*rel.parts).resolve()
            target = target_root.joinpath(*rel.parts).resolve()
            if source_root not in source.parents or not source.is_file():
                fail(f"{bucket} source object is missing or escapes its bucket")
            if target_root not in target.parents:
                fail(f"{bucket} destination path escapes its bucket")
            size = source.stat().st_size
            if size != item.get("size"):
                fail(f"{bucket} source object size differs from its manifest")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
            if target.stat().st_size != size or digest(source) != digest(target):
                fail(f"{bucket} restored object failed byte-for-byte verification")
            bucket_bytes += size

        actual = {
            path.relative_to(target_root).as_posix()
            for path in target_root.rglob("*") if path.is_file()
        }
        if actual != expected:
            fail(f"{bucket} restored file set differs from its manifest")
        if bucket_bytes != listed[bucket].get("downloaded_bytes"):
            fail(f"{bucket} restored byte total differs from its manifest")
        total_objects += len(objects)
        total_bytes += bucket_bytes

    shutil.copyfile(manifest_path, destination / "storage-manifest.json")
    print(
        f"Disposable Storage filesystem restore: PASS "
        f"({total_objects} objects, {total_bytes} bytes; both buckets private)"
    )

if __name__ == "__main__":
    main()
