import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const registry = JSON.parse(readFileSync(new URL("./docs/audit/MSB_FINDINGS.json", import.meta.url), "utf8"));
const required = ["id","stage","category","title","severity","description","evidence","root_cause","proposed_solution","status","verification_test"];
const severities = new Set(registry.severity_levels);
const statuses = new Set(registry.statuses);
const ids = new Set();

assert.equal(registry.schema_version, 1, "Unsupported audit registry schema");
assert.ok(Array.isArray(registry.findings), "findings must be an array");
for (const finding of registry.findings) {
  for (const key of required) assert.ok(Object.hasOwn(finding, key), `${finding.id ?? "unknown"} missing ${key}`);
  assert.match(finding.id, /^MSB-[A-Z]+-\d{3}$/);
  assert.ok(!ids.has(finding.id), `Duplicate finding ID: ${finding.id}`);
  ids.add(finding.id);
  assert.ok(Number.isInteger(finding.stage) && finding.stage >= 1 && finding.stage <= 7, `Invalid stage: ${finding.id}`);
  assert.ok(severities.has(finding.severity), `Invalid severity: ${finding.id}`);
  assert.ok(statuses.has(finding.status), `Invalid status: ${finding.id}`);
  assert.ok(finding.title.trim() && finding.description.trim(), `Empty title/description: ${finding.id}`);
  assert.ok(Array.isArray(finding.evidence) && finding.evidence.length > 0, `Evidence required: ${finding.id}`);
  assert.ok(finding.verification_test.trim(), `Verification test required: ${finding.id}`);
  if (finding.status === "verified") {
    assert.ok(finding.verified_at && finding.verified_commit && finding.verification_result === "passed",
      `Verified finding requires timestamp, commit and passed result: ${finding.id}`);
  }
}
console.log(`MSB audit registry OK: ${registry.findings.length} findings, unique IDs and valid required fields.`);
