import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(".github/workflows/msb-encrypted-recovery-backup.yml", "utf8");
const storageScript = await readFile("scripts/backup_supabase_storage.mjs", "utf8");

assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /cron: "17 8 \* \* 0"/);
assert.match(workflow, /permissions:\s+contents: read/);
assert.match(workflow, /retention-days: 90/);
assert.match(workflow, /--cipher-algo AES256/);
assert.match(workflow, /passphrase-fd 0/);
assert.match(workflow, /30000000/);
assert.match(workflow, /MSB_BACKUP_DB_URL/);
assert.match(workflow, /MSB_BACKUP_SUPABASE_URL/);
assert.match(workflow, /MSB_BACKUP_SERVICE_ROLE_KEY/);
assert.match(workflow, /MSB_BACKUP_PASSPHRASE/);
assert.match(workflow, /--remote="\$SUPABASE_DB_URL"/);
assert.doesNotMatch(workflow, /--db-url/);
assert.doesNotMatch(workflow, /SUPABASE_SERVICE_ROLE_KEY\s*:\s*["'][^$]/);
assert.match(storageScript, /\["msb-files", "voice-recordings"\]/);
assert.match(storageScript, /storage\.from\(bucket\)\.download/);
assert.match(storageScript, /storage\.from\(bucket\)\.list/);
assert.match(storageScript, /bucket_configuration/);
assert.match(storageScript, /safeRelativePath/);
assert.match(storageScript, /target\.startsWith/);
assert.match(storageScript, /flag: "wx"/);
assert.doesNotMatch(storageScript, /\.remove\(/);
console.log("MSB encrypted recovery backup contract: OK");
