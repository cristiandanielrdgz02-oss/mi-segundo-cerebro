import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const apiUrl = process.env.API_URL;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;
const expectedUsers = Number(process.env.MSB_EXPECTED_AUTH_USERS);
if (!apiUrl || !serviceRoleKey || !Number.isInteger(expectedUsers) || expectedUsers < 0) {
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
