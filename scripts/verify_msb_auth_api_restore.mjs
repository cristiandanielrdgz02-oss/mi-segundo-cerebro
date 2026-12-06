import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const apiUrl = process.env.API_URL;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;
const anonKey = process.env.ANON_KEY || process.env.PUBLISHABLE_KEY;
const expectedUsers = Number(process.env.MSB_EXPECTED_AUTH_USERS);
if (!apiUrl || !serviceRoleKey || !anonKey || !Number.isInteger(expectedUsers) || expectedUsers < 0) {
  throw new Error("Auth API restore test is missing required local test inputs.");
}

const settingsResponse = await fetch(apiUrl + "/auth/v1/settings", {
  headers: { apikey: serviceRoleKey },
});
if (!settingsResponse.ok) {
  throw new Error("Local GoTrue settings endpoint did not respond successfully.");
}
await settingsResponse.json();

const client = createClient(apiUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

let total = 0;
let page = 1;
const perPage = 100;
while (true) {
  const { data, error } = await client.auth.admin.listUsers({ page, perPage });
  if (error) throw new Error("GoTrue admin user listing failed: " + error.message);
  const users = data?.users || [];
  total += users.length;
  if (users.length < perPage) break;
  page += 1;
  if (page > 1000) throw new Error("Auth user pagination safety limit exceeded.");
}
if (total !== expectedUsers) {
  throw new Error("GoTrue user count differs from the restored auth.users table.");
}
process.stdout.write("Disposable GoTrue API: healthy; admin listUsers count matches restored auth.users. No user data emitted.\n");


// Exercise two synthetic accounts through real GoTrue login and PostgREST RLS.
// These users are created only in the disposable local Supabase stack and removed below.
import { randomUUID } from "node:crypto";
const suffix = randomUUID();
const password = "MSB-E2E-" + randomUUID() + "-Aa9!";
const emailA = "msb-e2e-a-" + suffix + "@example.test";
const emailB = "msb-e2e-b-" + suffix + "@example.test";
const created = [];
try {
  for (const email of [emailA, emailB]) {
    const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data?.user?.id) throw new Error("Could not create synthetic E2E account in disposable Auth.");
    created.push(data.user.id);
  }
  const login = async (email) => {
    const isolated = createClient(apiUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await isolated.auth.signInWithPassword({ email, password });
    if (error || !data?.session?.access_token || !data?.user?.id) {
      throw new Error("Synthetic account could not sign in through GoTrue.");
    }
    return { user: data.user, db: createClient(apiUrl, anonKey, {
      global: { headers: { Authorization: "Bearer " + data.session.access_token } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }) };
  };
  const a = await login(emailA);
  const b = await login(emailB);
  if (a.user.id === b.user.id) throw new Error("Synthetic accounts unexpectedly share an identity.");
  const marker = "msb-e2e-" + suffix;
  const { data: inserted, error: insertError } = await a.db.from("subjects")
    .insert({ name: marker + "-A" }).select("id,user_id,name").single();
  if (insertError) throw new Error("Account A subject insert failed in disposable PostgREST: " + [insertError.code, insertError.message].filter(Boolean).join(" "));
  if (inserted?.user_id !== a.user.id) throw new Error("Account A subject insert returned an unexpected owner.");
  const { data: visibleToB, error: readError } = await b.db.from("subjects").select("id,user_id,name").eq("id", inserted.id);
  if (readError || (visibleToB || []).length !== 0) throw new Error("RLS exposed account A data to account B.");
  const { data: visibleToA, error: ownReadError } = await a.db.from("subjects").select("id,user_id,name").eq("id", inserted.id);
  if (ownReadError || (visibleToA || []).length !== 1) throw new Error("Account A could not read its own subject.");
  const { error: forgedInsertError } = await b.db.from("subjects")
    .insert({ name: marker + "-forged", user_id: a.user.id });
  if (!forgedInsertError) throw new Error("RLS accepted an attempt by account B to write as account A.");
  process.stdout.write("Disposable E2E: two synthetic accounts signed in; own-data access PASS; cross-account read/write isolation PASS.\\n");
} finally {
  for (const id of created) {
    const { error } = await client.auth.admin.deleteUser(id);
    if (error) throw new Error("Could not clean up a synthetic E2E account in disposable Auth.");
  }
}
