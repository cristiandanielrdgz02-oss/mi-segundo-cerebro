#!/usr/bin/env python3
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VERIFY = ROOT / "scripts" / "verify_msb_storage_manifest.py"
PREPARE = ROOT / "scripts" / "prepare_msb_restore_test.py"
RESTORE_WORKFLOW = ROOT / ".github" / "workflows" / "msb-recovery-restore-test.yml"
RESTORE_STORAGE = ROOT / "scripts" / "restore_msb_storage_test.py"
RESTORE_AUTH = ROOT / "scripts" / "restore_msb_auth_test.py"
INSPECT_AUTH = ROOT / "scripts" / "inspect_msb_auth_dump.py"
AUTH_WORKFLOW = ROOT / ".github" / "workflows" / "msb-auth-export-probe.yml"

class RecoveryHelperTests(unittest.TestCase):
    def run_script(self, script, *args, input_text=None):
        return subprocess.run([sys.executable, str(script), *map(str, args)], input=input_text, text=True, capture_output=True)


    def test_restore_workflow_isolated_and_secret_scoped(self):
        workflow = RESTORE_WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("image: postgres:17", workflow)
        self.assertIn("actions: read", workflow)
        self.assertRegex(workflow, r'default: "[0-9]{11}"')
        self.assertIn('sha256sum --check', workflow)
        self.assertIn("scripts/verify_msb_storage_manifest.py", workflow)
        self.assertIn("scripts/restore_msb_storage_test.py", workflow)
        self.assertIn("auth-data.sql", workflow)
        self.assertIn("scripts/restore_msb_auth_test.py", workflow)
        self.assertIn("Restore Auth users and identities into disposable PostgreSQL 17", workflow)
        self.assertIn("storage-api-restore-test:", workflow)
        self.assertIn("supabase start --exclude studio,mailpit,supavisor,edge-runtime,imgproxy,postgres-meta,logflare,vector,realtime", workflow)
        # Supabase CLI 3.5 ignora en silencio los nombres desconocidos: un nombre mal
        # escrito arranca (y descarga) servicios innecesarios.
        valid = {"gotrue", "realtime", "storage-api", "imgproxy", "kong", "mailpit", "postgrest",
                 "postgres-meta", "studio", "edge-runtime", "logflare", "vector", "supavisor"}
        excludes = re.findall(r"supabase start --exclude ([\w,-]+)", workflow)
        self.assertEqual(len(excludes), 3)
        for names in excludes:
            self.assertTrue(set(names.split(",")) <= valid, names)
        self.assertIn("scripts/restore_msb_storage_api_test.mjs", workflow)
        auth_workflow = AUTH_WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("--schema auth --data-only --use-copy", auth_workflow)
        self.assertIn("scripts/inspect_msb_auth_dump.py", auth_workflow)
        self.assertNotIn("upload-artifact", auth_workflow)
        self.assertIn("scripts/prepare_msb_restore_test.py", workflow)
        self.assertIn("msb_restore_test", workflow)
        self.assertIn("Verify restored schema, data and account isolation", workflow)
        self.assertNotIn("MSB_BACKUP_PASSPHRASE: ${{ secrets.MSB_BACKUP_PASSPHRASE }}\n    PGHOST", workflow)

    def test_auth_export_probe_counts_without_printing_user_data(self):
        dump = (
            "COPY auth.users (id, email, encrypted_password) FROM stdin;\n"
            "11111111-1111-4111-8111-111111111111\tprivate@example.invalid\thash-secret\n"
            "\\.\n"
            "COPY auth.identities (id, user_id, provider) FROM stdin;\n"
            "22222222-2222-4222-8222-222222222222\t11111111-1111-4111-8111-111111111111\temail\n"
            "33333333-3333-4333-8333-333333333333\t11111111-1111-4111-8111-111111111111\tgoogle\n"
            "\\.\n"
        )
        result = self.run_script(INSPECT_AUTH, input_text=dump)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("auth.users rows=1", result.stdout)
        self.assertIn("auth.identities rows=2", result.stdout)
        self.assertNotIn("private@example.invalid", result.stdout)
        self.assertNotIn("hash-secret", result.stdout)

    def test_auth_export_probe_rejects_missing_identity_table(self):
        dump = (
            "COPY auth.users (id) FROM stdin;\n"
            "11111111-1111-4111-8111-111111111111\n"
            "\\.\n"
        )
        result = self.run_script(INSPECT_AUTH, input_text=dump)
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("11111111-1111-4111-8111-111111111111", result.stdout)

    def test_auth_users_and_identities_restore_to_disposable_database(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "auth-data.sql"
            output = root / "auth-restore.sql"
            source.write_text(
                "COPY auth.users (id, email, encrypted_password) FROM stdin;\n"
                "11111111-1111-4111-8111-111111111111\tprivate@example.invalid\thash-secret\n"
                "\\.\n"
                "COPY auth.identities (id, user_id, provider) FROM stdin;\n"
                "22222222-2222-4222-8222-222222222222\t11111111-1111-4111-8111-111111111111\temail\n"
                "\\.\n",
                encoding="utf-8",
            )
            result = self.run_script(RESTORE_AUTH, source, output)
            self.assertEqual(result.returncode, 0, result.stderr)
            sql = output.read_text(encoding="utf-8")
            self.assertIn("CREATE TABLE auth.users", sql)
            self.assertIn("CREATE TABLE auth.identities", sql)
            self.assertIn("FOREIGN KEY (user_id)", sql)
            self.assertIn("Auth users/identities restore PASS", sql)
            self.assertNotIn("private@example.invalid", result.stdout)
            self.assertNotIn("hash-secret", result.stdout)

    def test_auth_restore_requires_users_and_identities(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "auth-data.sql"
            output = root / "auth-restore.sql"
            source.write_text(
                "COPY auth.users (id) FROM stdin;\n"
                "11111111-1111-4111-8111-111111111111\n"
                "\\.\n",
                encoding="utf-8",
            )
            result = self.run_script(RESTORE_AUTH, source, output)
            self.assertNotEqual(result.returncode, 0)

    def test_prepare_auth_ids_from_copy_blocks(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root / "data.sql"
            output = root / "auth-ids.sql"
            data.write_text(
                "COPY public.profiles (id, display_name) FROM stdin;\n"
                "11111111-1111-4111-8111-111111111111\tA\n"
                "22222222-2222-4222-8222-222222222222\tB\n"
                "\\.\n"
                "COPY public.subjects (id, user_id, name) FROM stdin;\n"
                "33333333-3333-4333-8333-333333333333\t11111111-1111-4111-8111-111111111111\tS\n"
                "\\.\n",
                encoding="utf-8",
            )
            result = self.run_script(PREPARE, data, output)
            self.assertEqual(result.returncode, 0, result.stderr)
            sql = output.read_text(encoding="utf-8")
            self.assertIn("11111111-1111-4111-8111-111111111111", sql)
            self.assertIn("22222222-2222-4222-8222-222222222222", sql)
            self.assertNotIn("33333333-3333-4333-8333-333333333333", sql)

    def test_prepare_auth_ids_allows_empty_public_auth_references(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root / "data.sql"
            output = root / "auth-ids.sql"
            data.write_text(
                'COPY "public"."profiles" (id, display_name) FROM stdin;\n'
                '\\.\n'
                'COPY public.subjects (id, user_id, name) FROM stdin;\n'
                '\\.\n',
                encoding="utf-8",
            )
            result = self.run_script(PREPARE, data, output)
            self.assertEqual(result.returncode, 0, result.stderr)
            sql = output.read_text(encoding="utf-8")
            self.assertIn("Synthetic Auth ID stubs", sql)
            self.assertNotIn("INSERT INTO auth.users", sql)
            self.assertIn("empty Auth seed is valid", result.stdout)

    def test_storage_manifest_and_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            storage = root / "storage"
            for bucket in ("msb-files", "voice-recordings"):
                (storage / bucket).mkdir(parents=True)
            payload = b"synthetic-storage-object"
            (storage / "msb-files" / "test.bin").write_bytes(payload)
            manifest = {
                "bucket_configuration": [
                    {"name": "msb-files", "public": False},
                    {"name": "voice-recordings", "public": False},
                ],
                "buckets": [
                    {"name": "msb-files", "object_count": 1, "downloaded_bytes": len(payload),
                     "objects": [{"path": "test.bin", "size": len(payload)}]},
                    {"name": "voice-recordings", "object_count": 0, "downloaded_bytes": 0, "objects": []},
                ],
            }
            (storage / "storage-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            result = self.run_script(VERIFY, root)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_storage_objects_restore_to_disposable_mirror_byte_for_byte(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            backup = root / "backup"
            storage = backup / "storage"
            destination = root / "restored"
            for bucket in ("msb-files", "voice-recordings"):
                (storage / bucket).mkdir(parents=True)
            payload = b"synthetic-private-storage-object" * 11
            (storage / "msb-files" / "nested" / "test.bin").parent.mkdir(parents=True)
            (storage / "msb-files" / "nested" / "test.bin").write_bytes(payload)
            manifest = {
                "bucket_configuration": [
                    {"name": "msb-files", "public": False},
                    {"name": "voice-recordings", "public": False},
                ],
                "buckets": [
                    {"name": "msb-files", "object_count": 1, "downloaded_bytes": len(payload),
                     "objects": [{"path": "nested/test.bin", "size": len(payload)}]},
                    {"name": "voice-recordings", "object_count": 0, "downloaded_bytes": 0, "objects": []},
                ],
            }
            (storage / "storage-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            result = self.run_script(RESTORE_STORAGE, backup, destination)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual((destination / "msb-files" / "nested" / "test.bin").read_bytes(), payload)
            self.assertTrue((destination / "storage-manifest.json").is_file())
            self.assertIn("1 objects", result.stdout)

    def test_storage_restore_rejects_path_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            storage = root / "backup" / "storage"
            for bucket in ("msb-files", "voice-recordings"):
                (storage / bucket).mkdir(parents=True)
            manifest = {
                "bucket_configuration": [
                    {"name": "msb-files", "public": False},
                    {"name": "voice-recordings", "public": False},
                ],
                "buckets": [
                    {"name": "msb-files", "object_count": 1, "downloaded_bytes": 1,
                     "objects": [{"path": "../escape.bin", "size": 1}]},
                    {"name": "voice-recordings", "object_count": 0, "downloaded_bytes": 0, "objects": []},
                ],
            }
            (storage / "storage-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            result = self.run_script(RESTORE_STORAGE, root / "backup", root / "restored")
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse((root / "escape.bin").exists())

    def test_storage_manifest_rejects_public_bucket(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            storage = root / "storage"
            for bucket in ("msb-files", "voice-recordings"):
                (storage / bucket).mkdir(parents=True)
            manifest = {
                "bucket_configuration": [
                    {"name": "msb-files", "public": True},
                    {"name": "voice-recordings", "public": False},
                ],
                "buckets": [
                    {"name": "msb-files", "object_count": 0, "downloaded_bytes": 0, "objects": []},
                    {"name": "voice-recordings", "object_count": 0, "downloaded_bytes": 0, "objects": []},
                ],
            }
            (storage / "storage-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            result = self.run_script(VERIFY, root)
            self.assertNotEqual(result.returncode, 0)

if __name__ == "__main__":
    unittest.main(verbosity=2)
