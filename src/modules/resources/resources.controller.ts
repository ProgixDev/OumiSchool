import path from "path";
import fs from "fs/promises";
import { Request, Response } from "express";
import * as service from "./resources.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";
import { ValidationError } from "../../shared/errors/AppError";
import { UploadResourceMultipartSchema } from "./resources.types";
import { isMimeAllowedForResourceType } from "../../shared/utils/upload";

export async function generateViewToken(
  req: Request,
  res: Response,
): Promise<void> {
  const result = await service.generateViewToken(
    req.user!.userId,
    req.params.id,
  );
  sendSuccess(res, result);
}

export async function serveResource(
  req: Request,
  res: Response,
): Promise<void> {
  const token = req.query.token as string | undefined;
  if (!token) {
    res.status(403).json({
      success: false,
      error: { code: "FORBIDDEN", message: "Token is required" },
    });
    return;
  }

  const { filePath, resourceType } = await service.serveResource(
    req.params.id,
    token,
  );

  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    res.redirect(filePath);
    return;
  }

  if (resourceType === "interactive") {
    const content = await fs.readFile(filePath, "utf-8");
    res.removeHeader("Content-Security-Policy");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.send(content);
  } else {
    res.download(filePath);
  }
}

export async function listResources(
  req: Request,
  res: Response,
): Promise<void> {
  const { uploaderId, subject, grade, isGame } = req.query as Record<
    string,
    string | undefined
  >;
  const userId = req.user?.userId;
  sendSuccess(
    res,
    await service.listResources(
      {
        uploaderId,
        subject,
        grade,
        isGame: isGame === "true" ? true : undefined,
      },
      userId,
    ),
  );
}

export async function getResource(req: Request, res: Response): Promise<void> {
  const userId = req.user?.userId;
  const result = await service.getResourceWithEntitlement(
    req.params.id,
    userId,
  );
  sendSuccess(res, result);
}

export async function uploadResource(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(res, await service.uploadResource(req.user!.userId, req.body));
}

export async function updateResource(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.updateResource(req.user!.userId, req.params.id, req.body),
  );
}

export async function deleteResource(
  req: Request,
  res: Response,
): Promise<void> {
  await service.archiveResource(req.user!.userId, req.params.id);
  sendNoContent(res);
}

export async function incrementView(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.incrementView(req.params.id));
}

export async function incrementDownload(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.incrementDownload(req.params.id));
}

export async function addToLibrary(req: Request, res: Response): Promise<void> {
  await service.addToLibrary(req.user!.userId, req.params.id);
  sendSuccess(res, { message: "Ressource ajoutée à votre bibliothèque." });
}

export async function getResourceActivity(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getResourceActivity(req.user!.userId, req.params.id),
  );
}

export async function recordResourceView(
  req: Request,
  res: Response,
): Promise<void> {
  const result = await service.recordResourceView(
    req.user!.userId,
    req.user!.role,
    req.params.id,
  );
  sendSuccess(res, result);
}

export async function downloadSecure(
  req: Request,
  res: Response,
): Promise<void> {
  const filePath = await service.getSecureDownloadPath(
    req.user!.userId,
    req.params.id,
  );

  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    res.redirect(filePath);
    return;
  }

  res.download(filePath);
}

async function cleanupFile(filePath?: string): Promise<void> {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore cleanup errors.
  }
}

export async function uploadResourceFile(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.file) {
    throw new ValidationError("No file uploaded");
  }

  try {
    const payload = UploadResourceMultipartSchema.parse(req.body);
    if (!isMimeAllowedForResourceType(payload.type, req.file.mimetype)) {
      throw new ValidationError(
        `Uploaded file MIME type "${req.file.mimetype}" is not allowed for type "${payload.type}"`,
      );
    }
    if (req.file.size <= 0) {
      throw new ValidationError("Uploaded file is empty");
    }

    const fileUrl = `/uploads/${path.basename(req.file.path)}`;
    const fileSize = String(req.file.size);

    const resource = await service.uploadResource(req.user!.userId, {
      ...payload,
      fileUrl,
      fileSize,
    });

    sendCreated(res, resource);
  } catch (error) {
    await cleanupFile(req.file.path);
    throw error;
  }
}
