import fs from "node:fs";
import assert from "node:assert/strict";

const paths = [
  ".github/workflows/msb-encrypted-recovery-backup.yml",
  ".github/workflows/msb-recovery-restore-test.yml",
];
const pins = new Map([
  ["actions/checkout", "11d5960a326750d5838078e36cf38b85af677262"],
  ["actions/upload-artifact", "ea165f8d65b6e75b540449e92b4886f43607fa02"],
  ["actions/download-artifact", "d3f86a106a0bac45b974a628896c90dbdf5c8093"],
  ["supabase/setup-cli", "1dedf2c611547ede7232d26866dd3c56ab903bbb"],
]);

for (const path of paths) {
  const source = fs.readFileSync(path, "utf8");
  for (const [action, sha] of pins) {
    const escaped = action.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
    const matches = [...source.matchAll(new RegExp("^\\s*uses:\\s*" + escaped + "@([^\\s]+)", "gm"))];
    for (const match of matches) assert.equal(match[1], sha, path + " must pin " + action);
  }
  const floating = source.match(/^\\s*uses:\\s*[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+@(?:v?\\d|main|master|latest)[^\\s]*$/gm) || [];
  assert.deepEqual(floating, [], path + " contains floating external action references");
}

const backup = fs.readFileSync(paths[0], "utf8");
const jobEnv = backup.match(/  encrypted-backup:[\\s\\S]*?    env:\\n([\\s\\S]*?)    steps:/);
assert.ok(jobEnv, "backup job env must remain explicit");
assert.doesNotMatch(jobEnv[1], /secrets\\./, "backup job-level env must not contain secrets");
assert.match(backup, /name: Export PostgreSQL roles, schema and data\\n        env:[\\s\\S]*?SUPABASE_DB_URL: \\$\\{\\{ secrets\\.MSB_BACKUP_DB_URL \\}\\}/);
assert.match(backup, /name: Export Auth users and identities for encrypted recovery\\n        env:[\\s\\S]*?SUPABASE_DB_URL: \\$\\{\\{ secrets\\.MSB_BACKUP_DB_URL \\}\\}/);
assert.match(backup, /name: Export private Storage objects\\n        env:[\\s\\S]*?SUPABASE_SERVICE_ROLE_KEY: \\$\\{\\{ secrets\\.MSB_BACKUP_SERVICE_ROLE_KEY \\}\\}/);
assert.match(backup, /name: Create checksums and encrypted archive\\n        env:[\\s\\S]*?MSB_BACKUP_PASSPHRASE: \\$\\{\\{ secrets\\.MSB_BACKUP_PASSPHRASE \\}\\}/);
assert.doesNotMatch(backup, /name: Install Supabase CLI\\n        env:/, "third-party CLI setup must not receive secrets");
assert.doesNotMatch(backup, /name: Install Storage export dependency\\n        env:/, "npm install must not receive production secrets");

console.log("MSB backup/restore workflow security contract: PASS");
