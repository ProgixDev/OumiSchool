/**
 * Upload PLACEHOLDER_RESOURCE.pdf to the oumischool-resources bucket at
 * resources/placeholder.pdf. Idempotent — re-running overwrites.
 *
 * Used by scripts/repoint-resources-to-placeholder.ts: that script points DB
 * rows at this object, so the object must exist first.
 *
 * Usage:
 *   npx ts-node scripts/upload-placeholder.ts
 *   npx ts-node scripts/upload-placeholder.ts --file path/to/file.pdf
 */

import "dotenv/config";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import {
  BUCKET_RESOURCES,
  STORAGE_PREFIX_RESOURCES,
} from "../src/shared/storage/supabase-storage";

const DEFAULT_FILE = path.join(__dirname, "..", "PLACEHOLDER_RESOURCE.pdf");
const STORAGE_KEY = `${STORAGE_PREFIX_RESOURCES}/placeholder.pdf`;

async function main() {
  const args = process.argv.slice(2);
  const fileFlagIdx = args.indexOf("--file");
  const filePath =
    fileFlagIdx >= 0 ? args[fileFlagIdx + 1] : DEFAULT_FILE;

  if (!filePath) {
    console.error("Missing file path after --file");
    process.exit(1);
  }

  if (!fs.existsSync(filePath)) {
    console.error("File not found:", filePath);
    console.error(
      "Export PLACEHOLDER_RESOURCE.md to PDF at the repo root first.",
    );
    process.exit(1);
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env",
    );
    process.exit(1);
  }

  const buffer = fs.readFileSync(filePath);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`Checking bucket: ${BUCKET_RESOURCES}`);
  const { data: bucketInfo, error: bucketGetErr } =
    await client.storage.getBucket(BUCKET_RESOURCES);

  if (bucketGetErr || !bucketInfo) {
    console.log(`Bucket not found. Creating ${BUCKET_RESOURCES}...`);
    const { error: createErr } = await client.storage.createBucket(
      BUCKET_RESOURCES,
      { public: false },
    );
    if (createErr) {
      console.error("Bucket creation failed:", createErr.message);
      process.exit(1);
    }
    console.log("Bucket created.");
  } else {
    console.log("Bucket exists.");
  }

  console.log(`Uploading ${filePath} (${buffer.length} bytes)`);
  console.log(`  -> bucket: ${BUCKET_RESOURCES}`);
  console.log(`  -> key:    ${STORAGE_KEY}`);

  const { error } = await client.storage
    .from(BUCKET_RESOURCES)
    .upload(STORAGE_KEY, buffer, {
      contentType: "application/pdf",
      cacheControl: "3600",
      upsert: true,
    });

  if (error) {
    console.error("Upload failed:", error.message);
    process.exit(1);
  }

  console.log("Placeholder uploaded successfully.");
  console.log("Next step:");
  console.log(
    "  npx ts-node scripts/repoint-resources-to-placeholder.ts --dry-run",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
