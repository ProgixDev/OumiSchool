import path from "path";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { ResourceStatus, UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./resources.repo";
import {
  ResourceRecord,
  UploadResourceInput,
  UpdateResourceInput,
} from "./resources.types";

async function requireActiveUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundError("User not found");
  }
  if (user.status !== "ACTIVE") {
    throw new ForbiddenError("Inactive accounts cannot perform this action");
  }
  return user;
}

async function resolveSubjectName(subjectInput: string): Promise<string> {
  const normalized = subjectInput.trim();
  if (!normalized) {
    throw new ValidationError("Subject is required");
  }

  const subject = await prisma.subject.findFirst({
    where: {
      OR: [
        { id: normalized },
        { name: { equals: normalized, mode: "insensitive" } },
      ],
    },
  });

  if (!subject) {
    throw new ValidationError("Subject is invalid");
  }

  return subject.name;
}

export async function listResources(
  filters: { uploaderId?: string; subject?: string } = {},
): Promise<ResourceRecord[]> {
  return repo.findPublished(filters);
}

export async function getResource(id: string): Promise<ResourceRecord> {
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.status !== ResourceStatus.PUBLISHED) {
    throw new ForbiddenError("Resource is not publicly available");
  }

  return resource;
}

export async function uploadResource(
  userId: string,
  data: UploadResourceInput,
): Promise<ResourceRecord> {
  const user = await requireActiveUser(userId);
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.TUTOR) {
    throw new ForbiddenError("Only admins and tutors can upload resources");
  }

  const subject = await resolveSubjectName(data.subject);

  return repo.createResource({
    title: data.title.trim(),
    description: data.description,
    subject,
    type: data.type,
    fileUrl: data.fileUrl,
    fileSize: data.fileSize,
    uploaderId: userId,
    tags: Array.from(new Set(data.tags)),
    status: data.status ?? ResourceStatus.DRAFT,
    isPaid: data.isPaid ?? false,
    price: data.isPaid ? data.price : undefined,
  });
}

export async function updateResource(
  userId: string,
  id: string,
  data: UpdateResourceInput,
): Promise<ResourceRecord> {
  const user = await requireActiveUser(userId);
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  const isOwner = resource.uploaderId === userId;
  if (!isOwner && user.role !== UserRole.ADMIN) {
    throw new ForbiddenError("Only owner or admin can update resource");
  }

  const subject = data.subject
    ? await resolveSubjectName(data.subject)
    : undefined;

  return repo.updateResource(id, {
    title: data.title?.trim(),
    description: data.description,
    subject,
    type: data.type,
    fileUrl: data.fileUrl,
    fileSize: data.fileSize,
    tags: data.tags ? Array.from(new Set(data.tags)) : undefined,
    status: data.status,
  });
}

export async function archiveResource(
  userId: string,
  id: string,
): Promise<void> {
  const user = await requireActiveUser(userId);
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  const isOwner = resource.uploaderId === userId;
  if (!isOwner && user.role !== UserRole.ADMIN) {
    throw new ForbiddenError("Only owner or admin can archive resource");
  }

  await repo.archiveResource(id);
}

export async function incrementView(id: string): Promise<ResourceRecord> {
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  return repo.incrementViewCount(id);
}

export async function incrementDownload(id: string): Promise<ResourceRecord> {
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  return repo.incrementDownloadCount(id);
}

/**
 * Validates entitlement for paid resources and returns the absolute file path
 * for streaming. Caller is responsible for res.download() / res.sendFile().
 */
export async function getSecureDownloadPath(
  userId: string,
  resourceId: string,
): Promise<string> {
  const resource = await repo.findById(resourceId);
  if (
    !resource ||
    resource.deletedAt ||
    resource.status !== ResourceStatus.PUBLISHED
  ) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.isPaid) {
    // Resolve the parent record for this user
    const parent = await prisma.parent.findUnique({ where: { userId } });
    if (!parent) {
      throw new ForbiddenError("Purchase required to download this resource");
    }
    const entitlement = await prisma.resourceEntitlement.findUnique({
      where: { parentId_resourceId: { parentId: parent.id, resourceId } },
    });
    if (!entitlement) {
      throw new ForbiddenError("Purchase required to download this resource");
    }
    if (entitlement.expiresAt && entitlement.expiresAt < new Date()) {
      throw new ForbiddenError("Resource entitlement has expired");
    }
  }

  await repo.incrementDownloadCount(resourceId);

  // fileUrl is either an absolute URL (external) or /uploads/<filename>
  if (resource.fileUrl.startsWith("/uploads/")) {
    const filename = path.basename(resource.fileUrl);
    return path.resolve(process.cwd(), "uploads", filename);
  }

  // External URL — return as-is so caller can redirect
  return resource.fileUrl;
}

/**
 * Returns whether the given parent user has an active entitlement for a resource.
 */
export async function getResourceWithEntitlement(
  resourceId: string,
  userId?: string,
): Promise<ResourceRecord & { hasEntitlement: boolean }> {
  const resource = await getResource(resourceId);

  let hasEntitlement = false;
  if (userId && resource.isPaid) {
    const parent = await prisma.parent.findUnique({ where: { userId } });
    if (parent) {
      const ent = await prisma.resourceEntitlement.findUnique({
        where: {
          parentId_resourceId: { parentId: parent.id, resourceId },
        },
      });
      hasEntitlement = !!ent;
    }
  } else if (!resource.isPaid) {
    hasEntitlement = true; // free resources are always accessible
  }

  return { ...resource, hasEntitlement };
}
