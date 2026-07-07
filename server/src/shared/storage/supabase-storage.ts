import { createClient, SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";
import path from "path";

export const BUCKET_RESOURCES = "oumischool-resources";
export const BUCKET_AVATARS = "oumischool-avatars";

export const AVATAR_URL_TTL_SECONDS = 60 * 60; // 1h
export const RESOURCE_DOWNLOAD_TTL_SECONDS = 5 * 60; // 5min

export const STORAGE_PREFIX_RESOURCES = "resources";
export const STORAGE_PREFIX_AVATARS = "avatars";

export type ObjectMetadata = {
  uploaderId: string;
  entityType: "resource" | "avatar";
  entityId?: string;
  originalName: string;
  mimeType: string;
};

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the environment",
    );
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export function buildStorageKey(prefix: string, originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const id = crypto.randomUUID();
  return `${prefix}/${id}${ext}`;
}

export async function uploadObject(
  bucket: string,
  key: string,
  body: Buffer,
  opts: { contentType: string; metadata: ObjectMetadata },
): Promise<void> {
  const { error } = await getClient()
    .storage.from(bucket)
    .upload(key, body, {
      contentType: opts.contentType,
      cacheControl: "3600",
      upsert: false,
      metadata: opts.metadata as unknown as Record<string, string>,
    });
  if (error) {
    throw new Error(
      `Supabase upload failed (${bucket}/${key}): ${error.message}`,
    );
  }
}

export async function updateObjectMetadata(
  bucket: string,
  key: string,
  metadata: Partial<ObjectMetadata>,
): Promise<void> {
  const { error } = await getClient()
    .storage.from(bucket)
    .update(key, Buffer.alloc(0), {
      metadata: metadata as unknown as Record<string, string>,
    })
    .catch((e) => ({ error: e }));
  if (error) {
    // non-fatal — metadata patch is best-effort for linking entityId
    console.warn(
      `[storage] metadata update failed for ${bucket}/${key}:`,
      error,
    );
  }
}

export async function createSignedUrl(
  bucket: string,
  key: string,
  ttlSeconds: number,
  options?: { download?: string },
): Promise<string> {
  const { data, error } = await getClient()
    .storage.from(bucket)
    .createSignedUrl(key, ttlSeconds, {
      download: options?.download,
    });
  if (error || !data) {
    throw new Error(
      `Supabase signed URL failed (${bucket}/${key}): ${error?.message ?? "no data"}`,
    );
  }
  return data.signedUrl;
}

export async function downloadObject(
  bucket: string,
  key: string,
): Promise<Buffer> {
  const { data, error } = await getClient().storage.from(bucket).download(key);
  if (error || !data) {
    throw new Error(
      `Supabase download failed (${bucket}/${key}): ${error?.message ?? "no data"}`,
    );
  }
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteObject(bucket: string, key: string): Promise<void> {
  const { error } = await getClient().storage.from(bucket).remove([key]);
  if (error) {
    throw new Error(
      `Supabase delete failed (${bucket}/${key}): ${error.message}`,
    );
  }
}

export async function deleteObjectSafe(
  bucket: string,
  key: string,
): Promise<void> {
  try {
    await deleteObject(bucket, key);
  } catch (err) {
    console.warn(
      `[storage] best-effort delete failed for ${bucket}/${key}:`,
      err,
    );
  }
}

export async function uploadAvatar(
  userId: string,
  file: { buffer: Buffer; mimetype: string; originalname: string },
  entityId: string,
): Promise<string> {
  const key = buildStorageKey(STORAGE_PREFIX_AVATARS, file.originalname);
  await uploadObject(BUCKET_AVATARS, key, file.buffer, {
    contentType: file.mimetype,
    metadata: {
      uploaderId: userId,
      entityType: "avatar",
      entityId,
      originalName: file.originalname,
      mimeType: file.mimetype,
    },
  });
  return key;
}

export async function deletePreviousAvatar(
  previousKey: string | null | undefined,
): Promise<void> {
  if (!previousKey) return;
  if (/^https?:\/\//.test(previousKey)) return;
  await deleteObjectSafe(BUCKET_AVATARS, previousKey);
}

export async function signAvatarUrl(
  key: string | null | undefined,
): Promise<string | null> {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  return createSignedUrl(BUCKET_AVATARS, key, AVATAR_URL_TTL_SECONDS);
}
