import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const root = process.argv[2];
const apiUrl = process.env.API_URL;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

if (!root || !apiUrl || !serviceRoleKey) {
  throw new Error("Storage API restore test requires a mirror directory and local Supabase service credentials.");
}

const manifest = JSON.parse(await readFile(path.join(root, "storage-manifest.json"), "utf8"));
const client = createClient(apiUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function safeFile(bucketRoot, relative) {
  if (typeof relative !== "string" || !relative || relative.startsWith("/") ||
      relative.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Unsafe object path in Storage manifest.");
  }
  const resolved = path.resolve(bucketRoot, ...relative.split("/"));
  if (!resolved.startsWith(path.resolve(bucketRoot) + path.sep)) {
    throw new Error("Storage object path escaped its bucket directory.");
  }
  return resolved;
}

const configured = new Map((manifest.bucket_configuration || []).map(item => [item.name, item]));
const buckets = manifest.buckets || [];
if (configured.size !== 2 || buckets.length !== 2) {
  throw new Error("Expected exactly two MSB Storage buckets in the backup manifest.");
}

for (const bucket of buckets) {
  const config = configured.get(bucket.name);
  if (!config || config.public !== false) {
    throw new Error("Only manifest-confirmed private buckets may be restored in this test.");
  }
  const options = { public: false };
  if (config.file_size_limit !== null && config.file_size_limit !== undefined) {
    options.fileSizeLimit = config.file_size_limit;
  }
  if (Array.isArray(config.allowed_mime_types)) {
    options.allowedMimeTypes = config.allowed_mime_types;
  }
  const { error: createError } = await client.storage.createBucket(bucket.name, options);
  if (createError) {
    throw new Error("Could not create a private test bucket: " + createError.message);
  }
}

let totalObjects = 0;
let totalBytes = 0;
for (const bucket of buckets) {
  const bucketRoot = path.join(root, bucket.name);
  const objects = bucket.objects || [];
  if (objects.length !== bucket.object_count) {
    throw new Error("Storage manifest object count mismatch.");
  }
  let bucketBytes = 0;

  for (const object of objects) {
    const sourcePath = safeFile(bucketRoot, object.path);
    const info = await stat(sourcePath);
    if (!info.isFile() || info.size !== object.size) {
      throw new Error("A restored Storage mirror file does not match its manifest size.");
    }
    const bytes = await readFile(sourcePath);
    const uploadOptions = {
      upsert: false,
      contentType: object.metadata?.mimetype || "application/octet-stream",
    };
    if (object.metadata?.cacheControl) {
      uploadOptions.cacheControl = String(object.metadata.cacheControl);
    }
    const { error: uploadError } = await client.storage.from(bucket.name).upload(object.path, bytes, uploadOptions);
    if (uploadError) {
      throw new Error("Storage API upload failed: " + uploadError.message);
    }

    const { data, error: downloadError } = await client.storage.from(bucket.name).download(object.path);
    if (downloadError || !data) {
      throw new Error("Storage API download verification failed: " + (downloadError?.message || "empty response"));
    }
    const recovered = Buffer.from(await data.arrayBuffer());
    if (recovered.length !== bytes.length || sha256(recovered) !== sha256(bytes)) {
      throw new Error("Storage API round-trip SHA-256 mismatch.");
    }
    bucketBytes += bytes.length;
  }

  if (bucketBytes !== bucket.downloaded_bytes) {
    throw new Error("Storage API restored byte total differs from the manifest.");
  }
  totalObjects += objects.length;
  totalBytes += bucketBytes;
  process.stdout.write("Supabase Storage API restore: " + bucket.name + " PASS (" + objects.length + " objects).\n");
}

const { data: actualBuckets, error: listError } = await client.storage.listBuckets();
if (listError) throw new Error("Could not verify restored bucket privacy: " + listError.message);
for (const bucket of buckets) {
  const actual = (actualBuckets || []).find(item => item.name === bucket.name);
  if (!actual || actual.public !== false) {
    throw new Error("Restored bucket is missing or is not private.");
  }
}

process.stdout.write(
  "Supabase Storage API round-trip: PASS (" + totalObjects + " objects, " + totalBytes + " bytes; all buckets private).\n"
);
