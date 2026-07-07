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
import {
  BUCKET_RESOURCES,
  STORAGE_PREFIX_RESOURCES,
  buildStorageKey,
  deleteObjectSafe,
  updateObjectMetadata,
  uploadObject,
} from "../../shared/storage/supabase-storage";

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

  const result = await service.serveResource(req.params.id, token);

  if (result.kind === "redirect") {
    res.redirect(result.url);
    return;
  }

  res.removeHeader("Content-Security-Policy");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(result.buffer);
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
  const url = await service.getSecureDownloadUrl(
    req.user!.userId,
    req.params.id,
  );
  res.redirect(url);
}

export async function uploadResourceFile(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.file) {
    throw new ValidationError("No file uploaded");
  }

  const payload = UploadResourceMultipartSchema.parse(req.body);
  if (!isMimeAllowedForResourceType(payload.type, req.file.mimetype)) {
    throw new ValidationError(
      `Uploaded file MIME type "${req.file.mimetype}" is not allowed for type "${payload.type}"`,
    );
  }
  if (req.file.size <= 0) {
    throw new ValidationError("Uploaded file is empty");
  }

  const key = buildStorageKey(STORAGE_PREFIX_RESOURCES, req.file.originalname);
  await uploadObject(BUCKET_RESOURCES, key, req.file.buffer, {
    contentType: req.file.mimetype,
    metadata: {
      uploaderId: req.user!.userId,
      entityType: "resource",
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
    },
  });

  try {
    const resource = await service.uploadResource(req.user!.userId, {
      ...payload,
      fileUrl: key,
      fileSize: String(req.file.size),
    });

    // Best-effort: patch metadata with the resource id now that we have it
    await updateObjectMetadata(BUCKET_RESOURCES, key, {
      entityId: resource.id,
    });

    sendCreated(res, resource);
  } catch (error) {
    await deleteObjectSafe(BUCKET_RESOURCES, key);
    throw error;
  }
}
