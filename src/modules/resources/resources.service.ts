import crypto from "crypto";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  BUCKET_RESOURCES,
  RESOURCE_DOWNLOAD_TTL_SECONDS,
  createSignedUrl,
  downloadObject,
} from "../../shared/storage/supabase-storage";
import {
  ActivityType,
  ResourceStatus,
  ResourceType,
  SubscriptionStatus,
  UserRole,
} from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./resources.repo";
import * as performanceRepo from "../performance/performance.repo";
import {
  ResourceRecord,
  UploadResourceInput,
  UpdateResourceInput,
} from "./resources.types";

function stripFileUrl<T extends { fileUrl?: string }>(
  record: T,
): Omit<T, "fileUrl"> {
  const { fileUrl: _, ...rest } = record as T & { fileUrl?: string };
  return rest;
}

/**
 * Resolves the parent record for a userId.
 * If the user is a parent, returns their Parent record directly.
 * If the user is a child, looks up the child's parent.
 */
async function resolveParentForUser(
  userId: string,
): Promise<{ id: string } | null> {
  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (parent) return parent;

  const child = await prisma.child.findFirst({
    where: { userId },
    select: { parentId: true },
  });
  if (child) {
    return { id: child.parentId };
  }

  return null;
}

/**
 * Returns true if the parent (resolved from userId) has an ACTIVE non-expired
 * subscription. Tutor-uploaded resources are bundled with any active plan.
 */
async function hasActiveSubscriptionForUser(userId: string): Promise<boolean> {
  const resolved = await resolveParentForUser(userId);
  if (!resolved) return false;
  const parent = await prisma.parent.findUnique({
    where: { id: resolved.id },
    include: { subscription: true },
  });
  if (!parent?.subscription) return false;
  if (parent.subscription.status !== SubscriptionStatus.ACTIVE) return false;
  if (new Date(parent.subscription.expiresAt) < new Date()) return false;
  return true;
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

async function findSubject(input: string) {
  const normalized = input.trim();
  if (!normalized) return null;
  return prisma.subject.findFirst({
    where: {
      OR: [
        { id: normalized },
        { name: { equals: normalized, mode: "insensitive" } },
      ],
    },
  });
}

async function resolveSubjectName(subjectInput: string): Promise<string> {
  const subject = await findSubject(subjectInput);
  if (!subject) throw new ValidationError("Subject is required");
  return subject.name;
}

export async function listResources(
  filters: {
    uploaderId?: string;
    subject?: string;
    grade?: string;
    isGame?: boolean;
  } = {},
  userId?: string,
) {
  const isOwner = !!filters.uploaderId && filters.uploaderId === userId;

  // CHILD scope enforcement: server-side, ignore any grade param from client
  // and pin to the child's registered grade. Untagged resources still show.
  let effectiveFilters = filters;
  if (userId && !isOwner) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (user?.role === UserRole.CHILD) {
      const child = await prisma.child.findFirst({
        where: { userId, deletedAt: null },
        select: { grade: true },
      });
      if (child?.grade) {
        effectiveFilters = { ...filters, grade: child.grade };
      }
    }
  }

  const records = isOwner
    ? await repo.findByUploader(filters.uploaderId!)
    : await repo.findPublished(effectiveFilters);

  let entitledIds = new Set<string>();
  let hasActiveSubscription = false;

  if (userId && !isOwner) {
    const resolved = await resolveParentForUser(userId);
    if (resolved) {
      const parentId = resolved.id;
      const entitlements = await prisma.resourceEntitlement.findMany({
        where: { parentId },
        select: { resourceId: true },
      });
      entitledIds = new Set(entitlements.map((e) => e.resourceId));
    }
    hasActiveSubscription = await hasActiveSubscriptionForUser(userId);
  }

  // When the tutor (owner) is fetching, batch-load activity for all resources
  type LibraryEntry = {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    date: Date;
  };
  type OrderEntry = {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    amount: number;
    currency: string;
    status: string;
    date: Date;
  };
  type ActivityPayload =
    | { type: "library"; entries: LibraryEntry[] }
    | { type: "orders"; entries: OrderEntry[] };

  const activityMap = new Map<string, ActivityPayload>();

  if (isOwner && records.length > 0) {
    const paidIds = records.filter((r) => r.isPaid).map((r) => r.id);
    const freeIds = records.filter((r) => !r.isPaid).map((r) => r.id);

    const [libraryEntries, orders] = await Promise.all([
      freeIds.length > 0
        ? prisma.resourceEntitlement.findMany({
            where: { resourceId: { in: freeIds }, orderId: null },
            include: {
              parent: {
                select: {
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                  user: { select: { email: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      paidIds.length > 0
        ? prisma.order.findMany({
            where: {
              items: { some: { resourceId: { in: paidIds } } },
              status: { in: ["PAID", "REFUNDED"] },
            },
            include: {
              items: { where: { resourceId: { in: paidIds } } },
              parent: {
                select: {
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                  user: { select: { email: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
    ]);

    // Group library entries by resourceId
    for (const id of freeIds) {
      activityMap.set(id, { type: "library" as const, entries: [] });
    }
    for (const entry of libraryEntries) {
      const existing = activityMap.get(entry.resourceId);
      if (existing && existing.type === "library") {
        existing.entries.push({
          id: entry.id,
          email: entry.parent.user.email,
          firstName: entry.parent.firstName,
          lastName: entry.parent.lastName,
          avatarUrl: entry.parent.avatarUrl,
          date: entry.createdAt,
        });
      }
    }

    // Group orders by resourceId (an order can have multiple items)
    for (const id of paidIds) {
      activityMap.set(id, { type: "orders" as const, entries: [] });
    }
    for (const order of orders) {
      for (const item of order.items) {
        if (!item.resourceId) continue;
        const existing = activityMap.get(item.resourceId);
        if (existing && existing.type === "orders") {
          existing.entries.push({
            id: order.id,
            email: order.parent.user.email,
            firstName: order.parent.firstName,
            lastName: order.parent.lastName,
            avatarUrl: order.parent.avatarUrl,
            amount: order.items
              .filter((i) => i.resourceId === item.resourceId)
              .reduce((sum, i) => sum + i.unitAmount * i.quantity, 0),
            currency: order.currency,
            status: order.status,
            date: order.createdAt,
          });
        }
      }
    }
  }

  return records.map((record) => {
    const isTutorResource = record.uploader?.role === UserRole.TUTOR;
    const isGameRecord = record.isGame === true;
    let hasEntitlement = false;
    if (!isOwner) {
      hasEntitlement =
        isGameRecord ||
        (isTutorResource && hasActiveSubscription) ||
        entitledIds.has(record.id);
    }

    const base = {
      ...stripFileUrl(record),
      hasEntitlement,
      ...(isTutorResource || isGameRecord
        ? { isPaid: false, price: null }
        : {}),
    };
    const activity = activityMap.get(record.id);
    if (activity) {
      return { ...base, activity };
    }
    return base;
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

  const stripped = stripFileUrl(resource);
  if (resource.uploader?.role === UserRole.TUTOR) {
    return { ...stripped, isPaid: false, price: null };
  }
  return stripped;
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
    data.isPaid = false;
    data.price = undefined;
  }

  if (data.isGame) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenError("Only admins can tag resources as games");
    }
    if (data.type !== ResourceType.INTERACTIVE) {
      throw new ValidationError(
        "Only interactive resources can be tagged as games",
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
    isGame: data.isGame ?? false,
    price: data.isPaid ? data.price : undefined,
    grade: data.grade,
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

  if (data.isGame !== undefined) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenError("Only admins can tag resources as games");
    }
    if (
      data.isGame &&
      (data.type ?? resource.type) !== ResourceType.INTERACTIVE
    ) {
      throw new ValidationError(
        "Only interactive resources can be tagged as games",
      );
    }
  }

  if (data.type && data.type !== ResourceType.INTERACTIVE && resource.isGame) {
    throw new ValidationError(
      "Cannot change type of a resource tagged as a game",
    );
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

  if (user.role === UserRole.TUTOR) {
    data.isPaid = false;
    data.price = undefined;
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
    grade: data.grade,
    isGame: data.isGame,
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

async function checkFreeLibraryAddQuota(parentId: string): Promise<void> {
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

  const maxAdds = parent.subscription.plan.maxResourceDownloads;
  if (maxAdds === 0) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const quota = await prisma.monthlyDownloadQuota.findUnique({
    where: {
      parentId_year_month: { parentId, year, month },
    },
  });

  if (quota && quota.downloads >= maxAdds) {
    throw new ForbiddenError(
      `Vous avez atteint votre limite d'ajouts de ressources gratuites (${maxAdds} par mois). Veuillez升级 votre plan pour en ajouter davantage.`,
    );
  }
}

async function incrementFreeLibraryAddQuota(parentId: string): Promise<void> {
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

function buildDownloadName(title: string, key: string): string {
  const ext = key.slice(key.lastIndexOf(".")) || "";
  const safe = title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "resource";
  return `${safe}${ext}`;
}

/**
 * Validates entitlement and returns a short-lived signed URL for downloading
 * the resource from Supabase Storage. Caller is responsible for res.redirect().
 */
export async function getSecureDownloadUrl(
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

  const isOwner = resource.uploaderId === userId;
  const isTutorResource = resource.uploader?.role === UserRole.TUTOR;
  const isGameResource = resource.isGame === true;
  const subscriptionActive =
    isTutorResource && !isOwner
      ? await hasActiveSubscriptionForUser(userId)
      : false;
  const tutorBundleAccess = isTutorResource && subscriptionActive;

  if (!isOwner && !tutorBundleAccess && !isGameResource) {
    const resolved = await resolveParentForUser(userId);
    if (!resolved) {
      throw new ForbiddenError("Accès refusé");
    }
    const parentId = resolved.id;

    const entitlement = await prisma.resourceEntitlement.findUnique({
      where: { parentId_resourceId: { parentId, resourceId } },
    });
    if (!entitlement) {
      throw new ForbiddenError(
        isTutorResource
          ? "Abonnement requis pour accéder aux ressources des tuteurs."
          : resource.isPaid
            ? "Purchase required to download this resource"
            : "Ajoutez cette ressource gratuite à votre bibliothèque avant de la télécharger.",
      );
    }
    if (entitlement.expiresAt && entitlement.expiresAt < new Date()) {
      throw new ForbiddenError("Resource entitlement has expired");
    }
  }

  await repo.incrementDownloadCount(resourceId);

  return createSignedUrl(
    BUCKET_RESOURCES,
    resource.fileUrl,
    RESOURCE_DOWNLOAD_TTL_SECONDS,
  );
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

  // Resource owners (tutors) always have access to their own resources
  const fullResource = await repo.findById(resourceId);
  if (userId && fullResource?.uploaderId === userId) {
    return { ...resource, hasEntitlement: true };
  }

  // Mini-games are free for all authenticated users
  if (fullResource?.isGame === true) {
    return {
      ...resource,
      isPaid: false,
      price: null,
      hasEntitlement: !!userId,
    };
  }

  // Tutor-uploaded resources are free; access bundled with active subscription
  if (fullResource?.uploader?.role === UserRole.TUTOR) {
    const subActive = userId
      ? await hasActiveSubscriptionForUser(userId)
      : false;
    return {
      ...resource,
      isPaid: false,
      price: null,
      hasEntitlement: subActive,
    };
  }

  if (userId) {
    const resolved = await resolveParentForUser(userId);
    if (resolved) {
      const parentId = resolved.id;
      const ent = await prisma.resourceEntitlement.findUnique({
        where: {
          parentId_resourceId: { parentId, resourceId },
        },
      });
      hasEntitlement = !!ent;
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

  await checkFreeLibraryAddQuota(parent.id);

  await prisma.resourceEntitlement.create({
    data: {
      parentId: parent.id,
      resourceId,
      orderId: null,
    },
  });

  await incrementFreeLibraryAddQuota(parent.id);
}

/**
 * Generates a short-lived token that grants access to view any resource
 * via the token-gated endpoint.  The caller must already be entitled to
 * the resource (same rules as secure download).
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

  const user = await requireActiveUser(userId);

  // Admins and the resource owner can always generate a token.
  // Tutor-uploaded resources are bundled with any active subscription.
  // Mini-games are free for all authenticated users.
  const isTutorResource = resource.uploader?.role === UserRole.TUTOR;
  const isOwner = resource.uploaderId === userId;
  const isGameResource = resource.isGame === true;
  const tutorBundleAccess =
    isTutorResource && !isOwner
      ? await hasActiveSubscriptionForUser(userId)
      : false;
  const isPrivileged =
    user.role === UserRole.ADMIN ||
    isOwner ||
    tutorBundleAccess ||
    isGameResource;

  if (!isPrivileged) {
    // Parent/child flow — validate entitlement the same way as secure download
    const resolved = await resolveParentForUser(userId);
    if (!resolved) {
      throw new ForbiddenError("Accès refusé");
    }
    const parentId = resolved.id;

    const entitlement = await prisma.resourceEntitlement.findUnique({
      where: {
        parentId_resourceId: { parentId, resourceId },
      },
    });

    if (!entitlement) {
      throw new ForbiddenError(
        isTutorResource
          ? "Abonnement requis pour accéder aux ressources des tuteurs."
          : resource.isPaid
            ? "Purchase required to access this resource"
            : "Ajoutez cette ressource gratuite à votre bibliothèque avant d'y accéder.",
      );
    }
    if (entitlement.expiresAt && entitlement.expiresAt < new Date()) {
      throw new ForbiddenError("Resource entitlement has expired");
    }
  }

  // Resolve parent record for storing the token
  let parentId: string;
  const resolvedParent = await resolveParentForUser(userId);
  if (resolvedParent) {
    parentId = resolvedParent.id;
  } else if (isPrivileged) {
    // For admins/tutors we store a sentinel — use their userId as parentId
    // won't work because FK constraint. Instead, skip parentId constraint
    // by finding any parent. Better: make parentId nullable or use userId.
    // Simplest approach: for privileged users we just pick a system parent.
    // Actually let's create the token without the FK by using a raw approach.
    // BETTER: just generate the token in-memory without persisting for privileged users.
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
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

export type ServeResourceResult =
  | { kind: "redirect"; url: string }
  | { kind: "inline"; buffer: Buffer; resourceType: string };

/**
 * Validates a view token and returns either a redirect URL (for downloads/video)
 * or an inline buffer (for interactive HTML, which needs server-side CSP handling).
 */
export async function serveResource(
  resourceId: string,
  token: string,
): Promise<ServeResourceResult> {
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

  await repo.incrementViewCount(resourceId);

  const resourceType = resource.type;
  const fileExt = (resource.fileUrl ?? "").toLowerCase().split(".").pop() ?? "";
  const isHtmlFile = fileExt === "html" || fileExt === "htm";

  if (resourceType === ResourceType.INTERACTIVE && isHtmlFile) {
    const buffer = await downloadObject(BUCKET_RESOURCES, resource.fileUrl);
    return { kind: "inline", buffer, resourceType };
  }

  const url = await createSignedUrl(
    BUCKET_RESOURCES,
    resource.fileUrl,
    RESOURCE_DOWNLOAD_TTL_SECONDS,
  );
  return { kind: "redirect", url };
}

export async function getResourceActivity(userId: string, resourceId: string) {
  const resource = await repo.findById(resourceId);
  if (!resource) throw new NotFoundError("Resource not found");

  // Only the uploader (tutor) or an admin can view activity
  if (resource.uploaderId !== userId) {
    const user = await requireActiveUser(userId);
    if (user.role !== "ADMIN") {
      throw new ForbiddenError("Only the resource owner can view activity");
    }
  }

  if (resource.isPaid) {
    const orders = await repo.findOrdersByResourceId(resourceId);
    return {
      type: "orders" as const,
      entries: orders.map((o) => ({
        id: o.id,
        email: o.parent.user.email,
        firstName: o.parent.firstName,
        lastName: o.parent.lastName,
        avatarUrl: o.parent.avatarUrl,
        amount: o.items.reduce((sum, i) => sum + i.unitAmount * i.quantity, 0),
        currency: o.currency,
        status: o.status,
        date: o.createdAt,
      })),
    };
  }

  const entries = await repo.findLibraryEntriesByResourceId(resourceId);
  return {
    type: "library" as const,
    entries: entries.map((e) => ({
      id: e.id,
      email: e.parent.user.email,
      firstName: e.parent.firstName,
      lastName: e.parent.lastName,
      avatarUrl: e.parent.avatarUrl,
      date: e.createdAt,
    })),
  };
}

export async function recordResourceView(
  userId: string,
  role: UserRole,
  resourceId: string,
): Promise<{ recorded: boolean }> {
  if (role !== UserRole.CHILD) {
    throw new ForbiddenError("Only child accounts can record resource views");
  }

  const [child, resource] = await Promise.all([
    prisma.child.findFirst({ where: { userId, deletedAt: null } }),
    prisma.resource.findUnique({ where: { id: resourceId } }),
  ]);
  if (!child) throw new NotFoundError("Child profile not found");
  if (!resource || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }

  const subject = await findSubject(resource.subject);
  if (!subject) return { recorded: false };

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const recorded = await prisma.$transaction(async (tx) => {
    const existing = await tx.performanceRecord.findFirst({
      where: {
        childId: child.id,
        activityType: ActivityType.RESOURCE,
        title: resource.title,
        recordedAt: { gte: today, lt: tomorrow },
      },
    });
    if (existing) return false;

    await performanceRepo.createRecord(
      {
        childId: child.id,
        subjectId: subject.id,
        activityType: ActivityType.RESOURCE,
        title: resource.title,
        attended: true,
      },
      tx,
    );
    await performanceRepo.refreshChildAggregates(child.id, tx);
    return true;
  });

  return { recorded };
}
