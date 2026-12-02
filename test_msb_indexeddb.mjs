import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const app = fs.readFileSync(new URL("./js/msb-app.js", import.meta.url), "utf8");
const start = app.indexOf("function openMSBFileDB()");
const end = app.indexOf("function loadExternalScript", start);
assert.ok(start >= 0 && end > start, "Deben existir las operaciones de biblioteca IndexedDB");
const source = app.slice(start, end);

function createHarness({ fail = false } = {}) {
  const state = { records: new Map(), closed: 0, tx: null };
  const indexedDB = {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          transaction() {
            const tx = {
              error: fail ? new Error("QuotaExceededError") : null,
              objectStore() {
                return {
                  put(value) {
                    if (!fail) state.records.set(value.id, value);
                    queueMicrotask(() => {
                      if (fail) { tx.onerror?.(); tx.onabort?.(); }
                      else tx.oncomplete?.();
                    });
                  },
                  delete(id) {
                    if (!fail) state.records.delete(id);
                    queueMicrotask(() => {
                      if (fail) { tx.onerror?.(); tx.onabort?.(); }
                      else tx.oncomplete?.();
                    });
                  },
                  get(id) {
                    const request = {};
                    queueMicrotask(() => {
                      request.result = state.records.get(id);
                      request.onsuccess?.();
                      tx.oncomplete?.();
                    });
                    return request;
                  }
                };
              },
              abort() { queueMicrotask(() => tx.onabort?.()); }
            };
            state.tx = tx;
            return tx;
          },
          close() { state.closed++; }
        };
        req.onsuccess?.();
      });
      return req;
    }
  };
  const api = vm.runInNewContext(`(() => {
    const MSB_FILE_DB = "msb-files";
    const MSB_FILE_STORE = "originals";
    ${source}
    return { saveMSBOriginal, deleteMSBOriginal, getMSBOriginal };
  })()`, { indexedDB, queueMicrotask });
  return { api, state };
}

{
  const h = createHarness();
  const file = { name: "apuntes.pdf", type: "application/pdf", size: 123 };
  assert.equal(await h.api.saveMSBOriginal(file, { id: "doc-1", createdAt: "now", owner: "user-A" }), true);
  assert.equal((await h.api.getMSBOriginal("doc-1")).owner, "user-A");
  assert.equal(await h.api.deleteMSBOriginal("doc-1"), true);
  assert.equal(await h.api.getMSBOriginal("doc-1"), null);
  assert.ok(h.state.closed >= 4, "Cada transacción debe cerrar su conexión");
}

{
  const h = createHarness({ fail: true });
  await assert.rejects(h.api.saveMSBOriginal({ name: "fallo.pdf" }, { id: "doc-fail" }), /QuotaExceededError/);
  assert.ok(h.state.closed >= 1, "Una transacción abortada también debe cerrar la conexión");
}

console.log("MSB IndexedDB transaction recovery checks: OK");
