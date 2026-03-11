import crypto from "crypto";
import path from "path";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  ResourceStatus,
  ResourceType,
  SubscriptionStatus,
  UserRole,
} from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./resources.repo";
import {
  ResourceRecord,
  UploadResourceInput,
  UpdateResourceInput,
} from "./resources.types";

function stripFileUrl<T extends { fileUrl?: string }>(
  record: T,
): Omit<T, "fileUrl"> {
  const { fileUrl: _omit, ...rest } = record as T & { fileUrl?: string };
  return rest;
}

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
  userId?: string,
): Promise<(Omit<ResourceRecord, "fileUrl"> & { hasEntitlement: boolean })[]> {
  const isOwner = !!filters.uploaderId && filters.uploaderId === userId;
  const records = isOwner
    ? await repo.findByUploader(filters.uploaderId!)
    : await repo.findPublished(filters);

  let entitledIds = new Set<string>();
  let hasPaidAccess = false;

  if (userId) {
    const parent = await prisma.parent.findUnique({ where: { userId } });
    if (parent) {
      const [entitlements, sub] = await Promise.all([
        prisma.resourceEntitlement.findMany({
          where: { parentId: parent.id },
          select: { resourceId: true },
        }),
        prisma.subscription.findFirst({
          where: { parentId: parent.id },
          include: { plan: true },
        }),
      ]);

      entitledIds = new Set(entitlements.map((e) => e.resourceId));

      hasPaidAccess =
        sub?.status === SubscriptionStatus.ACTIVE &&
        new Date(sub.expiresAt) >= new Date() &&
        sub.plan.includesPaidResources;
    }
  }

  return records.map((record) => {
    let hasEntitlement = false;
    if (record.isPaid) {
      hasEntitlement = entitledIds.has(record.id) || hasPaidAccess;
    } else {
      hasEntitlement = entitledIds.has(record.id);
    }
    return { ...stripFileUrl(record), hasEntitlement };
  });
}

export async function getResource(
  id: string,
): Promise<Omit<ResourceRecord, "fileUrl">> {
  const resource = await repo.findById(id);
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.status !== ResourceStatus.PUBLISHED) {
    throw new ForbiddenError("Resource is not publicly available");
  }

  return stripFileUrl(resource);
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

  if (user.role === UserRole.TUTOR) {
    const tutor = await prisma.tutor.findUnique({ where: { userId } });
    const tutorSubjects = tutor?.subjects ?? [];
    const isValidSubject = tutorSubjects.some(
      (s) => s.toLowerCase() === subject.toLowerCase(),
    );
    if (!isValidSubject) {
      throw new ForbiddenError(
        `Vous ne pouvez pas créer une ressource pour la matière "${subject}". Vos matières autorisées sont: ${tutorSubjects.join(", ")}`,
      );
    }
  }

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

  if (subject && user.role === UserRole.TUTOR) {
    const tutor = await prisma.tutor.findUnique({ where: { userId } });
    const tutorSubjects = tutor?.subjects ?? [];
    const isValidSubject = tutorSubjects.some(
      (s) => s.toLowerCase() === subject.toLowerCase(),
    );
    if (!isValidSubject) {
      throw new ForbiddenError(
        `Vous ne pouvez pas modifier la matière en "${subject}". Vos matières autorisées sont: ${tutorSubjects.join(", ")}`,
      );
    }
  }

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

async function hasPaidResourceAccess(parentId: string): Promise<boolean> {
  const parent = await prisma.parent.findFirst({
    where: { id: parentId },
    include: {
      subscription: {
        include: {
          plan: true,
        },
      },
    },
  });

  if (!parent?.subscription) return false;
  if (parent.subscription.status !== SubscriptionStatus.ACTIVE) return false;
  if (new Date(parent.subscription.expiresAt) < new Date()) return false;

  return parent.subscription.plan.includesPaidResources;
}

async function checkDownloadQuota(parentId: string): Promise<void> {
  const parent = await prisma.parent.findFirst({
    where: { id: parentId },
    include: {
      subscription: {
        include: {
          plan: true,
        },
      },
    },
  });

  if (!parent?.subscription) return;
  if (parent.subscription.status !== SubscriptionStatus.ACTIVE) return;
  if (new Date(parent.subscription.expiresAt) < new Date()) return;

  const maxDownloads = parent.subscription.plan.maxResourceDownloads;
  if (maxDownloads === 0) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const quota = await prisma.monthlyDownloadQuota.findUnique({
    where: {
      parentId_year_month: { parentId, year, month },
    },
  });

  if (quota && quota.downloads >= maxDownloads) {
    throw new ForbiddenError(
      `Vous avez atteint votre limite de téléchargements (${maxDownloads} par mois). Veuillez升级 votre plan pour plus de téléchargements.`,
    );
  }
}

async function incrementDownloadQuota(parentId: string): Promise<void> {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  await prisma.monthlyDownloadQuota.upsert({
    where: {
      parentId_year_month: { parentId, year, month },
    },
    update: {
      downloads: { increment: 1 },
    },
    create: {
      parentId,
      year,
      month,
      downloads: 1,
    },
  });
}

function isPlatformResource(uploaderId: string): Promise<boolean> {
  return prisma.user.findUnique({ where: { id: uploaderId } }).then((user) => {
    return user?.role === UserRole.ADMIN;
  });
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

  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) {
    throw new ForbiddenError("Accès refusé");
  }

  const sub = await prisma.subscription.findFirst({
    where: { parentId: parent.id },
    include: { plan: true },
  });
  const hasActiveSub =
    sub?.status === SubscriptionStatus.ACTIVE &&
    new Date(sub.expiresAt) >= new Date();

  if (!resource.isPaid) {
    if (!hasActiveSub || !sub!.plan.includesFreeResources) {
      throw new ForbiddenError(
        "Votre abonnement ne permet pas l'accès aux ressources gratuites.",
      );
    }
    await checkDownloadQuota(parent.id);
    await incrementDownloadQuota(parent.id);
  } else {
    const isPlatform = await isPlatformResource(resource.uploaderId);

    if (!isPlatform) {
      const entitlement = await prisma.resourceEntitlement.findUnique({
        where: { parentId_resourceId: { parentId: parent.id, resourceId } },
      });
      if (!entitlement) {
        throw new ForbiddenError("Purchase required to download this resource");
      }
      if (entitlement.expiresAt && entitlement.expiresAt < new Date()) {
        throw new ForbiddenError("Resource entitlement has expired");
      }
    } else {
      if (!hasActiveSub || !sub!.plan.includesPaidResources) {
        throw new ForbiddenError(
          "Ce ressource payante nécessite un abonnement incluant l'accès aux ressources payantes",
        );
      }
      await checkDownloadQuota(parent.id);
      await incrementDownloadQuota(parent.id);
    }
  }

  await repo.incrementDownloadCount(resourceId);

  if (resource.fileUrl.startsWith("/uploads/")) {
    const filename = path.basename(resource.fileUrl);
    return path.resolve(process.cwd(), "uploads", filename);
  }

  return resource.fileUrl;
}

/**
 * Returns whether the given parent user has an active entitlement for a resource.
 * fileUrl is always stripped — clients must use download-secure to get the file.
 */
export async function getResourceWithEntitlement(
  resourceId: string,
  userId?: string,
): Promise<Omit<ResourceRecord, "fileUrl"> & { hasEntitlement: boolean }> {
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

      if (!hasEntitlement) {
        const isPlatform = await isPlatformResource(
          (await repo.findById(resourceId))!.uploaderId,
        );
        if (isPlatform) {
          hasEntitlement = await hasPaidResourceAccess(parent.id);
        }
      }
    }
  } else if (!resource.isPaid) {
    if (userId) {
      const parent = await prisma.parent.findUnique({ where: { userId } });
      if (parent) {
        const sub = await prisma.subscription.findFirst({
          where: { parentId: parent.id },
          include: { plan: true },
        });
        hasEntitlement =
          sub?.status === SubscriptionStatus.ACTIVE &&
          new Date(sub.expiresAt) >= new Date() &&
          sub.plan.includesFreeResources;
      }
    } else {
      hasEntitlement = false;
    }
  }

  return { ...resource, hasEntitlement };
}

export async function addToLibrary(
  userId: string,
  resourceId: string,
): Promise<void> {
  const resource = await repo.findById(resourceId);
  if (
    !resource ||
    resource.deletedAt ||
    resource.status !== ResourceStatus.PUBLISHED
  ) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.isPaid) {
    throw new ForbiddenError(
      "Paid resources must be purchased, not added to library",
    );
  }

  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) {
    throw new ForbiddenError("Accès refusé");
  }

  const sub = await prisma.subscription.findFirst({
    where: { parentId: parent.id },
    include: { plan: true },
  });

  if (
    !sub ||
    sub.status !== SubscriptionStatus.ACTIVE ||
    new Date(sub.expiresAt) < new Date() ||
    !sub.plan.includesFreeResources
  ) {
    throw new ForbiddenError(
      "Votre abonnement ne permet pas l'accès aux ressources gratuites.",
    );
  }

  const existing = await prisma.resourceEntitlement.findUnique({
    where: { parentId_resourceId: { parentId: parent.id, resourceId } },
  });
  if (existing) return;

  await prisma.resourceEntitlement.create({
    data: {
      parentId: parent.id,
      resourceId,
      orderId: null,
    },
  });
}

/**
 * Generates a short-lived token that grants access to view an interactive
 * (HTML) resource via the web viewer.  The caller must already be entitled
 * to the resource (same rules as secure download).
 */
export async function generateViewToken(
  userId: string,
  resourceId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const resource = await repo.findById(resourceId);
  if (
    !resource ||
    resource.deletedAt ||
    resource.status !== ResourceStatus.PUBLISHED
  ) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.type !== ResourceType.INTERACTIVE) {
    throw new ValidationError(
      "View tokens are only available for interactive (HTML) resources",
    );
  }

  const user = await requireActiveUser(userId);

  // Admins and the resource owner (tutor) can always generate a token
  const isPrivileged =
    user.role === UserRole.ADMIN || resource.uploaderId === userId;

  if (!isPrivileged) {
    // Parent flow — validate entitlement the same way as secure download
    const parent = await prisma.parent.findUnique({ where: { userId } });
    if (!parent) {
      throw new ForbiddenError("Accès refusé");
    }

    const sub = await prisma.subscription.findFirst({
      where: { parentId: parent.id },
      include: { plan: true },
    });
    const hasActiveSub =
      sub?.status === SubscriptionStatus.ACTIVE &&
      new Date(sub.expiresAt) >= new Date();

    if (!resource.isPaid) {
      if (!hasActiveSub || !sub!.plan.includesFreeResources) {
        throw new ForbiddenError(
          "Votre abonnement ne permet pas l'accès aux ressources gratuites.",
        );
      }
    } else {
      const isPlatform = await isPlatformResource(resource.uploaderId);
      if (!isPlatform) {
        const entitlement = await prisma.resourceEntitlement.findUnique({
          where: {
            parentId_resourceId: { parentId: parent.id, resourceId },
          },
        });
        if (!entitlement) {
          throw new ForbiddenError("Purchase required to access this resource");
        }
        if (entitlement.expiresAt && entitlement.expiresAt < new Date()) {
          throw new ForbiddenError("Resource entitlement has expired");
        }
      } else {
        if (!hasActiveSub || !sub!.plan.includesPaidResources) {
          throw new ForbiddenError(
            "Ce ressource payante nécessite un abonnement incluant l'accès aux ressources payantes",
          );
        }
      }
    }
  }

  // Find the parent record for the token (admins/tutors viewing won't have one,
  // so we create a lightweight "system" parent lookup or use a nullable parentId).
  // For simplicity, admins/tutors use the first available parent or we store
  // parentId as the user's own parent record if it exists. Since the schema
  // requires parentId, for admin/tutor we look up or create a placeholder.
  let parentId: string;
  const parentRecord = await prisma.parent.findUnique({ where: { userId } });
  if (parentRecord) {
    parentId = parentRecord.id;
  } else if (isPrivileged) {
    // For admins/tutors we store a sentinel — use their userId as parentId
    // won't work because FK constraint. Instead, skip parentId constraint
    // by finding any parent. Better: make parentId nullable or use userId.
    // Simplest approach: for privileged users we just pick a system parent.
    // Actually let's create the token without the FK by using a raw approach.
    // BETTER: just generate the token in-memory without persisting for privileged users.
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

    // Store with a special marker — use a raw query or adjust model.
    // For now, for privileged users we persist token with a workaround:
    // find or create a system parent. Actually the cleanest solution:
    // just return a signed token for privileged users without DB storage.
    // We'll use a simple HMAC approach for admin/tutor tokens.
    const secret = process.env.JWT_SECRET || "oumischool-secret";
    const payload = `${resourceId}:${userId}:${expiresAt.getTime()}`;
    const hmac = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");
    const privilegedToken = `priv_${Buffer.from(payload).toString("base64url")}.${hmac}`;
    return { token: privilegedToken, expiresAt };
  } else {
    throw new ForbiddenError("Accès refusé");
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

  await prisma.resourceViewToken.create({
    data: {
      resourceId,
      parentId,
      token,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

/**
 * Validates a view token and returns the absolute file-system path to the
 * HTML file so the caller can stream it.
 */
export async function serveHtmlResource(
  resourceId: string,
  token: string,
): Promise<string> {
  if (!token) {
    throw new ForbiddenError("Token is required");
  }

  const resource = await repo.findById(resourceId);
  if (
    !resource ||
    resource.deletedAt ||
    resource.status !== ResourceStatus.PUBLISHED
  ) {
    throw new NotFoundError("Resource not found");
  }

  if (resource.type !== ResourceType.INTERACTIVE) {
    throw new ValidationError(
      "This resource is not an interactive HTML resource",
    );
  }

  // Check for privileged token (admin/tutor HMAC tokens)
  if (token.startsWith("priv_")) {
    const secret = process.env.JWT_SECRET || "oumischool-secret";
    const [encodedPayload, hmac] = token.slice(5).split(".");
    if (!encodedPayload || !hmac) {
      throw new ForbiddenError("Invalid token");
    }
    const payload = Buffer.from(encodedPayload, "base64url").toString();
    const expectedHmac = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    if (!crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expectedHmac))) {
      throw new ForbiddenError("Invalid token");
    }

    const [tokenResourceId, , expiresAtStr] = payload.split(":");
    if (tokenResourceId !== resourceId) {
      throw new ForbiddenError("Token does not match this resource");
    }
    if (Date.now() > Number(expiresAtStr)) {
      throw new ForbiddenError("Token has expired");
    }
  } else {
    // Standard parent token — look up from DB
    const viewToken = await prisma.resourceViewToken.findUnique({
      where: { token },
    });

    if (!viewToken) {
      throw new ForbiddenError("Invalid or expired token");
    }
    if (viewToken.resourceId !== resourceId) {
      throw new ForbiddenError("Token does not match this resource");
    }
    if (new Date() > viewToken.expiresAt) {
      throw new ForbiddenError("Token has expired");
    }
  }

  // Increment view count
  await repo.incrementViewCount(resourceId);

  // Resolve the file path
  if (resource.fileUrl.startsWith("/uploads/")) {
    const filename = path.basename(resource.fileUrl);
    return path.resolve(process.cwd(), "uploads", filename);
  }

  return resource.fileUrl;
}
