import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const outputRoot = process.argv[2];

if (!supabaseUrl || !serviceKey || !outputRoot) {
  throw new Error("Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or output directory.");
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
  throw new Error("SUPABASE_URL must be the canonical HTTPS Supabase project URL.");
}

const client = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const buckets = ["msb-files", "voice-recordings"];
const { data: configuredBuckets, error: bucketError } = await client.storage.listBuckets();
if (bucketError) throw new Error("Could not inspect Storage bucket configuration: " + bucketError.message);
const manifest = {
  created_at: new Date().toISOString(),
  project_ref: new URL(supabaseUrl).hostname.split(".")[0],
  bucket_configuration: (configuredBuckets || []).filter(bucket => buckets.includes(bucket.name)).map(bucket => ({
    name: bucket.name,
    public: bucket.public,
    file_size_limit: bucket.fileSizeLimit ?? null,
    allowed_mime_types: bucket.allowedMimeTypes ?? null,
  })),
  buckets: [],
};

function safeRelativePath(value) {
  const normalized = String(value).replaceAll("\\", "/");
  if (!normalized || normalized.startsWith("/") || normalized.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Unsafe Storage object path rejected.");
  }
  return normalized;
}

async function listFolder(bucket, folder, files) {
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.storage.from(bucket).list(folder, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error("Storage list failed for " + bucket + "/" + folder + ": " + error.message);
    const entries = data || [];
    for (const entry of entries) {
      if (!entry.name || entry.name === "." || entry.name === "..") continue;
      const relative = safeRelativePath(folder ? folder + "/" + entry.name : entry.name);
      if (entry.id === null && entry.metadata === null) {
        await listFolder(bucket, relative, files);
      } else {
        files.push({ path: relative, metadata: entry.metadata || null, id: entry.id || null, updated_at: entry.updated_at || null, created_at: entry.created_at || null, last_accessed_at: entry.last_accessed_at || null });
      }
    }
    if (entries.length < pageSize) break;
  }
}

for (const bucket of buckets) {
  const files = [];
  await listFolder(bucket, "", files);
  const bucketRoot = path.join(outputRoot, bucket);
  await mkdir(bucketRoot, { recursive: true });
  let downloadedBytes = 0;
  for (const file of files) {
    const relative = safeRelativePath(file.path);
    const { data, error } = await client.storage.from(bucket).download(relative);
    if (error || !data) throw new Error("Storage download failed for " + bucket + "/" + relative + ": " + (error?.message || "empty response"));
    const bytes = Buffer.from(await data.arrayBuffer());
    const target = path.resolve(bucketRoot, ...relative.split("/"));
    if (!target.startsWith(path.resolve(bucketRoot) + path.sep)) throw new Error("Storage path escaped bucket directory.");
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes, { flag: "wx" });
    file.size = bytes.byteLength;
    downloadedBytes += bytes.byteLength;
  }
  manifest.buckets.push({ name: bucket, object_count: files.length, downloaded_bytes: downloadedBytes, objects: files });
  process.stdout.write("Backed up " + files.length + " objects from private bucket " + bucket + ".\n");
}

await writeFile(path.join(outputRoot, "storage-manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
