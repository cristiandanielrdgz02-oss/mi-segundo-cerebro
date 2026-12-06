#!/usr/bin/env python3
"""Verify private Storage backup files against storage-manifest.json without printing object names."""
import json
import sys
from pathlib import Path, PurePosixPath

EXPECTED_BUCKETS = {"msb-files", "voice-recordings"}

def fail(message: str) -> None:
    raise SystemExit(f"Storage archive verification failed: {message}")

def main() -> None:
    if len(sys.argv) != 2:
        fail("usage: verify_msb_storage_manifest.py <backup-root>")
    root = Path(sys.argv[1]).resolve()
    storage = root / "storage"
    manifest_path = storage / "storage-manifest.json"
    if not manifest_path.is_file():
        fail("storage-manifest.json is missing")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    configured = {item.get("name"): item for item in manifest.get("bucket_configuration", [])}
    listed = {item.get("name"): item for item in manifest.get("buckets", [])}
    if set(listed) != EXPECTED_BUCKETS:
        fail("manifest does not describe exactly the two expected buckets")
    if set(configured) != EXPECTED_BUCKETS:
        fail("private bucket configuration is incomplete")
    total_objects = 0
    total_bytes = 0
    for bucket in sorted(EXPECTED_BUCKETS):
        if configured[bucket].get("public") is not False:
            fail(f"{bucket} is not recorded as private")
        entry = listed[bucket]
        objects = entry.get("objects")
        if not isinstance(objects, list) or entry.get("object_count") != len(objects):
            fail(f"{bucket} object count does not match its manifest")
        expected_paths = set()
        bucket_root = (storage / bucket).resolve()
        bucket_bytes = 0
        for obj in objects:
            raw = obj.get("path")
            if not isinstance(raw, str) or not raw:
                fail(f"{bucket} contains an invalid object path")
            rel = PurePosixPath(raw)
            if rel.is_absolute() or any(part in ("", ".", "..") for part in raw.split("/")) or any(part in ("", ".", "..") for part in rel.parts):
                fail(f"{bucket} contains an unsafe object path")
            target = (bucket_root.joinpath(*rel.parts)).resolve()
            if bucket_root not in target.parents:
                fail(f"{bucket} object escaped its bucket directory")
            if raw in expected_paths:
                fail(f"{bucket} manifest contains a duplicate object path")
            expected_paths.add(raw)
            if not target.is_file():
                fail(f"{bucket} has a missing object file")
            actual_size = target.stat().st_size
            if actual_size != obj.get("size"):
                fail(f"{bucket} object size differs from the manifest")
            bucket_bytes += actual_size
        actual_paths = {
            p.relative_to(bucket_root).as_posix()
            for p in bucket_root.rglob("*") if p.is_file()
        }
        if actual_paths != expected_paths:
            fail(f"{bucket} contains unmanifested or missing files")
        if bucket_bytes != entry.get("downloaded_bytes"):
            fail(f"{bucket} total byte count differs from the manifest")
        total_objects += len(objects)
        total_bytes += bucket_bytes
    print(f"Storage archive verification: PASS ({total_objects} objects, {total_bytes} bytes; both buckets private)")

if __name__ == "__main__":
    main()
