import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import process from "node:process";

const apiUrl = process.env.API_URL;
const anonKey = process.env.ANON_KEY || process.env.PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;
if (!apiUrl || !anonKey || !serviceRoleKey) throw new Error("Missing disposable Supabase browser-test configuration.");

const admin = createClient(apiUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const suffix = randomUUID();
const password = "MSB-Browser-E2E-" + randomUUID() + "-Aa9!";
const emails = [`msb-browser-a-${suffix}@example.test`, `msb-browser-b-${suffix}@example.test`];
const users = [];
let browser;
let server;
const port = 4179;

try {
  for (const email of emails) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data?.user?.id) throw new Error("Could not create disposable browser-test user.");
    users.push(data.user.id);
  }

  const umd = await readFile(new URL("../node_modules/@supabase/supabase-js/dist/umd/supabase.js", import.meta.url));
  server = createServer((req, res) => {
    if (req.url === "/supabase.js") {
      res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
      res.end(umd);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end("<!doctype html><html><head><meta charset=utf-8><title>MSB isolated browser test</title></head><body><main id=app>MSB E2E</main><script src=/supabase.js></script></body></html>");
  });
  await new Promise((resolve, reject) => server.listen(port, "127.0.0.1", resolve).once("error", reject));

  browser = await chromium.launch({ headless: true });
  const contexts = [await browser.newContext(), await browser.newContext()];
  const pages = await Promise.all(contexts.map(async (context, index) => {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(({ apiUrl, anonKey, email, password }) => {
      window.msb = window.supabase.createClient(apiUrl, anonKey, {
        auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "msb-browser-e2e-auth" },
      });
      return window.msb.auth.signInWithPassword({ email, password }).then(({ data, error }) => {
        if (error || !data.session) throw new Error("Browser context sign-in failed.");
        window.msbUserId = data.user.id;
      });
    }, { apiUrl, anonKey, email: emails[index], password });
    return page;
  }));

  const [pageA, pageB] = pages;
  const ids = await Promise.all(pages.map(page => page.evaluate(() => window.msbUserId)));
  if (ids[0] === ids[1]) throw new Error("Browser contexts unexpectedly share an account identity.");

  const marker = "msb-browser-e2e-" + suffix;
  const ownA = await pageA.evaluate(async (name) => {
    const { data, error } = await window.msb.from("subjects").insert({ name }).select("id,user_id,name").single();
    if (error) throw new Error("Browser A insert failed: " + error.message);
    return data;
  }, marker + "-A");
  const ownB = await pageB.evaluate(async (name) => {
    const { data, error } = await window.msb.from("subjects").insert({ name }).select("id,user_id,name").single();
    if (error) throw new Error("Browser B insert failed: " + error.message);
    return data;
  }, marker + "-B");
  if (ownA.user_id !== ids[0] || ownB.user_id !== ids[1]) throw new Error("RLS did not bind inserts to the signed-in browser identity.");

  const crossRead = await pageB.evaluate(async (id) => {
    const { data, error } = await window.msb.from("subjects").select("id").eq("id", id);
    if (error) throw new Error("Cross-account read request errored unexpectedly: " + error.message);
    return data.length;
  }, ownA.id);
  if (crossRead !== 0) throw new Error("Browser B read Browser A's private row.");

  const forged = await pageB.evaluate(async ({ name, userId }) => {
    const { error } = await window.msb.from("subjects").insert({ name, user_id: userId });
    return Boolean(error);
  }, { name: marker + "-forged", userId: ids[0] });
  if (!forged) throw new Error("Browser B forged a write owned by Browser A.");

  await Promise.all(pages.map(page => page.reload()));
  const persistence = await Promise.all(pages.map(async (page, i) => page.evaluate(({ expectedId, apiUrl, anonKey }) => {
    window.msb = window.supabase.createClient(apiUrl, anonKey, {
      auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "msb-browser-e2e-auth" },
    });
    return window.msb.auth.getSession().then(async ({ data: { session }, error }) => {
    if (error || !session || session.user.id !== expectedId) return false;
    const { data, error: readError } = await window.msb.from("subjects").select("id").eq("user_id", expectedId);
    return !readError && data.some(row => row.id);
    });
  }, { expectedId: ids[i], apiUrl, anonKey }))));
  if (!persistence.every(Boolean)) throw new Error("Browser session/data did not persist after reload.");

  await pageA.evaluate(() => window.msb.auth.signOut());
  const independent = await pageB.evaluate(async (expectedId) => {
    const { data: { session }, error } = await window.msb.auth.getSession();
    return !error && session?.user.id === expectedId;
  }, ids[1]);
  if (!independent) throw new Error("Signing out Browser A affected Browser B session.");

  process.stdout.write("Two independent Chromium contexts: separate authenticated users PASS; own-row persistence after reload PASS; cross-account read isolation PASS; forged-owner write rejection PASS; sign-out isolation PASS.\n");
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  for (const id of users) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error("Failed to clean up disposable browser-test account.");
  }
}
