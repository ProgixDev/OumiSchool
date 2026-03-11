import { Prisma } from "@prisma/client";
import { z } from "zod";

const ResourceTypeSchema = z.enum([
  "document",
  "video",
  "audio",
  "image",
  "interactive",
  "other",
]);
const ResourceStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);

const TagsSchema = z.preprocess(
  (value) => {
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
          const parsed = JSON.parse(trimmed);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return trimmed.split(",").map((tag) => tag.trim());
    }
    return [];
  },
  z.array(z.string().trim().min(1).max(32)).max(15).default([]),
);

const FileUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      value.startsWith("/uploads/") ||
      z.string().url().safeParse(value).success,
    "fileUrl must be an absolute URL or an /uploads path",
  );

export const UploadResourceSchema = z.object({
  title: z.string().trim().min(3).max(160),
  subject: z.string().trim().min(2).max(120),
  type: ResourceTypeSchema,
  fileUrl: FileUrlSchema,
  fileSize: z.string().optional(),
  description: z.string().trim().max(2000).optional(),
  tags: TagsSchema,
  status: ResourceStatusSchema.optional(),
  isPaid: z.boolean().optional(),
  price: z.number().int().positive().optional(), // price in cents
});

export const UpdateResourceSchema = UploadResourceSchema.partial();

export const UploadResourceMultipartSchema = z.object({
  title: z.string().trim().min(3).max(160),
  subject: z.string().trim().min(2).max(120),
  type: z.preprocess(
    (value) => (typeof value === "string" ? value.toLowerCase() : value),
    ResourceTypeSchema,
  ),
  description: z.string().trim().max(2000).optional(),
  tags: TagsSchema,
  status: z
    .preprocess(
      (value) => (typeof value === "string" ? value.toUpperCase() : value),
      ResourceStatusSchema,
    )
    .optional(),
  isPaid: z.preprocess((value) => value === "true", z.boolean()).optional(),
  price: z.preprocess((value) => {
    if (typeof value === "string" && value) {
      const parsed = parseInt(value, 10);
      return isNaN(parsed) ? undefined : parsed;
    }
    return undefined;
  }, z.number().int().positive().optional()),
});

export type UploadResourceInput = z.infer<typeof UploadResourceSchema>;
export type UpdateResourceInput = z.infer<typeof UpdateResourceSchema>;
export type UploadResourceMultipartInput = z.infer<
  typeof UploadResourceMultipartSchema
>;

export type ResourceRecord = Prisma.ResourceGetPayload<{
  include: {
    uploader: {
      select: {
        id: true;
        email: true;
        role: true;
        status: true;
      };
    };
  };
}>;
