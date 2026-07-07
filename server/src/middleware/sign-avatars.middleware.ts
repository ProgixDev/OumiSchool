import { Request, Response, NextFunction } from "express";
import { signAvatarUrl } from "../shared/storage/supabase-storage";

async function signAvatarUrlsDeep(value: unknown): Promise<unknown> {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return value;
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) {
    return Promise.all(value.map(signAvatarUrlsDeep));
  }

  const entries = await Promise.all(
    Object.entries(value as Record<string, unknown>).map(async ([key, v]) => {
      if (key === "avatarUrl" && (typeof v === "string" || v === null)) {
        return [key, await signAvatarUrl(v)] as const;
      }
      return [key, await signAvatarUrlsDeep(v)] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/**
 * Walks response payloads and replaces every `avatarUrl` field with a
 * short-lived Supabase signed URL. External URLs are passed through unchanged.
 * Must be registered before the routers so `res.json` is wrapped on every request.
 */
export function signAvatarsMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const origJson = res.json.bind(res);
  res.json = (payload: unknown): Response => {
    signAvatarUrlsDeep(payload)
      .then((signed) => origJson(signed))
      .catch((err) => {
        console.error("[sign-avatars] failed to sign payload:", err);
        origJson(payload);
      });
    return res;
  };
  next();
}
