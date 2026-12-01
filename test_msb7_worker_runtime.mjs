import fs from "node:fs/promises";
import assert from "node:assert/strict";

const source = await fs.readFile(new URL("./worker.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const worker = (await import(moduleUrl)).default;
const originalFetch = globalThis.fetch;

const cases = [
  { name: "missing token", token: null, status: null, payload: null, expected: 401 },
  { name: "missing session", token: "fake-token", status: 403, payload: { code: "session_not_found" }, expected: 401 },
  { name: "auth rate limit", token: "fake-token", status: 429, payload: { code: "over_request_rate_limit" }, expected: 429 },
  { name: "auth outage", token: "fake-token", status: 503, payload: { message: "temporarily unavailable" }, expected: 503 },
  { name: "unrelated forbidden", token: "fake-token", status: 403, payload: { code: "forbidden" }, expected: 403 }
];

try {
  for (const item of cases) {
    globalThis.fetch = async () => new Response(JSON.stringify(item.payload || {}), {
      status: item.status || 200,
      headers: { "Content-Type": "application/json" }
    });

    const headers = { Origin: "https://mi-segundo-cerebro-2e2.pages.dev" };
    if (item.token) headers.Authorization = "Bearer " + item.token;
    const request = new Request("https://worker.test/admin/stats", {
      method: "GET",
      headers
    });
    const response = await worker.fetch(request, {
      SUPABASE_URL: "https://project.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key"
    });
    assert.equal(response.status, item.expected, item.name);
    const body = await response.json();
    assert.equal(body.ok, false, item.name);
  }
  console.log("MSB Worker runtime auth tests: OK");
} finally {
  globalThis.fetch = originalFetch;
}
