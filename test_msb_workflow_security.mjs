import fs from "node:fs";
import assert from "node:assert/strict";

const paths = [
  ".github/workflows/msb-encrypted-recovery-backup.yml",
  ".github/workflows/msb-recovery-restore-test.yml",
  ".github/workflows/msb-auth-export-probe.yml",
  ".github/workflows/msb-production-quality.yml",
];
const pins = new Map([
  ["actions/checkout", "11d5960a326750d5838078e36cf38b85af677262"],
  ["actions/setup-node", "49933ea5288caeca8642d1e84afbd3f7d6820020"],
  ["actions/upload-artifact", "ea165f8d65b6e75b540449e92b4886f43607fa02"],
  ["actions/download-artifact", "d3f86a106a0bac45b974a628896c90dbdf5c8093"],
  ["supabase/setup-cli", "1dedf2c611547ede7232d26866dd3c56ab903bbb"],
]);

for (const path of paths) {
  const source = fs.readFileSync(path, "utf8");
  const actionLines = source.split(/\r?\n/).filter(line => /^\s*(?:-\s*)?uses:/.test(line));
  assert.ok(actionLines.length > 0, path + " must contain external actions");
  for (const line of actionLines) {
    const match = line.match(/^\s*(?:-\s*)?uses:\s*([^@\s]+)@([0-9a-f]{40})(?:\s+#.*)?$/);
    assert.ok(match, path + " has an unpinned or malformed action reference: " + line.trim());
    assert.equal(pins.get(match[1]), match[2], path + " has an unreviewed action SHA for " + match[1]);
  }
}

const backup = fs.readFileSync(paths[0], "utf8");
const jobStart = backup.indexOf("  encrypted-backup:");
const stepsStart = backup.indexOf("    steps:", jobStart);
assert.ok(jobStart >= 0 && stepsStart > jobStart, "backup job structure must be present");
assert.doesNotMatch(backup.slice(jobStart, stepsStart), /secrets\./, "backup job-level env must not contain secrets");
const validateStart = backup.indexOf("- name: Validate required secrets");
const validateEnd = backup.indexOf("- name: Install Supabase CLI", validateStart);
assert.ok(validateStart >= 0 && validateEnd > validateStart, "backup secret validation step must exist");
const backupValidation = backup.slice(validateStart, validateEnd);
assert.doesNotMatch(backupValidation, /^\s+(?:SUPABASE_DB_URL|SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|MSB_BACKUP_PASSPHRASE):/m, "backup validation must not receive raw secret values");
for (const flag of ["HAS_SUPABASE_DB_URL", "HAS_SUPABASE_URL", "HAS_SERVICE_ROLE_KEY", "HAS_BACKUP_PASSPHRASE"]) {
  assert.match(backupValidation, new RegExp(flag + ": \\$\\{\\{ secrets\\.[A-Z_]+ != '' \\}\\}"), "backup validation must use boolean presence flags");
}
assert.match(backup, /name: Export PostgreSQL roles, schema and data\n        env:[\s\S]*?SUPABASE_DB_URL: \$\{\{ secrets\.MSB_BACKUP_DB_URL \}\}/);
assert.match(backup, /name: Export Auth users and identities for encrypted recovery\n        env:[\s\S]*?SUPABASE_DB_URL: \$\{\{ secrets\.MSB_BACKUP_DB_URL \}\}/);
assert.match(backup, /name: Export private Storage objects\n        env:[\s\S]*?SUPABASE_SERVICE_ROLE_KEY: \$\{\{ secrets\.MSB_BACKUP_SERVICE_ROLE_KEY \}\}/);
assert.match(backup, /name: Create checksums and encrypted archive\n        env:[\s\S]*?MSB_BACKUP_PASSPHRASE: \$\{\{ secrets\.MSB_BACKUP_PASSPHRASE \}\}/);
assert.doesNotMatch(backup, /name: Install Supabase CLI\n        env:/, "third-party CLI setup must not receive secrets");
assert.doesNotMatch(backup, /name: Install Storage export dependency\n        env:/, "npm install must not receive production secrets");
assert.match(backup, /@supabase\/supabase-js@2\.120\.0 --ignore-scripts/);

const restore = fs.readFileSync(paths[1], "utf8");
assert.ok(restore.split(/\r?\n/).length < 700, "restore workflow must not contain accidental duplicated jobs");
const restoreValidateStart = restore.indexOf("- name: Validate inputs");
const restoreValidateEnd = restore.indexOf("- name: Download encrypted backup artifact", restoreValidateStart);
assert.ok(restoreValidateStart >= 0 && restoreValidateEnd > restoreValidateStart, "restore input validation step must exist");
assert.doesNotMatch(restore.slice(restoreValidateStart, restoreValidateEnd), /secrets\./, "restore input validation must not receive the backup passphrase");
assert.match(restore, /@supabase\/supabase-js@2\.120\.0 --ignore-scripts/);

const authProbe = fs.readFileSync(paths[2], "utf8");
const authValidateStart = authProbe.indexOf("- name: Validate read-only export secret");
const authValidateEnd = authProbe.indexOf("- name: Stream Auth users", authValidateStart);
assert.ok(authValidateStart >= 0 && authValidateEnd > authValidateStart, "Auth export validation step must exist");
assert.doesNotMatch(authProbe.slice(authValidateStart, authValidateEnd), /SUPABASE_DB_URL: \$\{\{ secrets\./, "Auth export validation must not receive the database URL");

const quality = fs.readFileSync(paths[3], "utf8");
assert.match(quality, /permissions:\n  contents: read/);

console.log("MSB recovery and privileged CI workflow security contract: PASS");
