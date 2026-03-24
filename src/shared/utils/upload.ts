import multer, { StorageEngine } from "multer";
import path from "path";
import fs from "fs";
import { ValidationError } from "../errors/AppError";
import { ResourceType } from "../constants/enums";

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage: StorageEngine = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, name);
  },
});

const RESOURCE_TYPE_MIME_RULES: Record<string, string[]> = {
  [ResourceType.DOCUMENT]: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
  ],
  [ResourceType.VIDEO]: [
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "video/x-msvideo",
  ],
  [ResourceType.INTERACTIVE]: ["text/html"],
};

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".txt",
  ".mp4",
  ".webm",
  ".mov",
  ".avi",
  ".html",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
]);

const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const ALLOWED_MIME_TYPES = new Set([
  ...Object.values(RESOURCE_TYPE_MIME_RULES).flat(),
  ...IMAGE_MIME_TYPES,
]);

export function isMimeAllowedForResourceType(
  resourceType: string,
  mimeType: string,
): boolean {
  if (!mimeType) return false;
  return RESOURCE_TYPE_MIME_RULES[resourceType]?.includes(mimeType) ?? false;
}

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 75 * 1024 * 1024, // 75 MB hard cap
    files: 1,
    fields: 20,
    fieldSize: 64 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    console.log(
      "[upload] originalname:",
      file.originalname,
      "ext:",
      extension,
      "mime:",
      file.mimetype,
    );
    if (!extension || !ALLOWED_EXTENSIONS.has(extension)) {
      cb(new ValidationError("Unsupported file extension"));
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new ValidationError("Unsupported file MIME type"));
      return;
    }
    if (file.originalname.length > 200) {
      cb(new ValidationError("File name is too long"));
      return;
    }
    cb(null, true);
  },
});

export const UPLOAD_DIR_PATH = UPLOAD_DIR;
