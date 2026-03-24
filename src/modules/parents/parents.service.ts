import bcrypt from "bcryptjs";
import {
  NotFoundError,
  ForbiddenError,
  DomainError,
  ValidationError,
  ConflictError,
} from "../../shared/errors/AppError";
import { SubscriptionStatus, UserRole } from "../../shared/constants/enums";
import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";
import { createUser } from "../auth/auth.repo";
import {
  AssignChildLessonInput,
  ChildRecord,
  CreateChildInput,
  MutateChildEnrolledSubjectInput,
  ParentProfile,
  SetChildEnrolledSubjectsInput,
  UpdateChildInput,
  UpdateParentProfileInput,
} from "./parents.types";
import * as repo from "./parents.repo";

export interface ChildProgress {
  progress: number;
  lessonsCompleted: number;
  totalLessons: number;
  scheduledLessons: number;
  improvementPercentage: number;
}

async function requireParent(userId: string): Promise<ParentProfile> {
  const parent = await repo.findParentByUserId(userId);
  if (!parent) {
    throw new NotFoundError("Parent profile not found");
  }

  if (parent.user.status !== "ACTIVE") {
    throw new ForbiddenError("Inactive parent account");
  }

  return parent;
}

function ensureOwnership(child: ChildRecord, parentId: string): void {
  if (child.parentId !== parentId) {
    throw new ForbiddenError("You can only access your own children");
  }

  if (child.deletedAt) {
    throw new NotFoundError("Child not found");
  }
}

async function checkMaxChildrenLimit(parentId: string): Promise<void> {
  const parent = await repo.findParentById(parentId);
  if (!parent?.subscription) return;

  const { subscription } = parent;
  if (subscription.status !== SubscriptionStatus.ACTIVE) return;
  if (new Date(subscription.expiresAt) < new Date()) return;

  const plan = subscription.plan;
  if (plan.maxChildren === null) return;

  const childrenCount = parent.children.length;
  if (childrenCount >= plan.maxChildren) {
    throw new ValidationError(
      `Vous avez atteint le nombre maximum d'enfants (${plan.maxChildren}) pour votre plan "${plan.name}". Veuillez升级 votre plan pour ajouter plus d'enfants.`,
    );
  }
}

async function hashAndCreateChildUser(
  email: string,
  password: string,
  tx: Prisma.TransactionClient,
) {
  const passwordHash = await bcrypt.hash(
    password,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );
  return createUser(
    {
      email: email.toLowerCase(),
      passwordHash,
      role: UserRole.CHILD,
      emailVerified: true,
    },
    tx,
  );
}

export async function getParentProfile(userId: string): Promise<ParentProfile> {
  return requireParent(userId);
}

export async function updateParentProfile(
  userId: string,
  data: UpdateParentProfileInput,
): Promise<ParentProfile> {
  await requireParent(userId);

  return repo.updateParentByUserId(userId, {
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    location: data.location,
    avatarUrl: data.avatarUrl,
    preferredLanguage: data.preferredLanguage,
    timezone: data.timezone,
    notificationPreferences: data.notificationPreferences as
      | Prisma.InputJsonValue
      | undefined,
    privacySettings: data.privacySettings as Prisma.InputJsonValue | undefined,
  });
}

export async function listChildren(userId: string): Promise<ChildRecord[]> {
  const parent = await requireParent(userId);
  return repo.findChildrenByParentId(parent.id);
}

export async function createChild(
  userId: string,
  data: CreateChildInput,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);

  await checkMaxChildrenLimit(parent.id);

  const childData = {
    parentId: parent.id,
    name: data.name,
    dateOfBirth: new Date(data.dateOfBirth),
    grade: data.grade,
    avgScore: 0,
    attendanceRate: 0,
    enrolledSubjects: [],
  };

  if (!data.email || !data.password) {
    return repo.createChild(childData);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await hashAndCreateChildUser(
        data.email!,
        data.password!,
        tx,
      );
      return repo.createChildWithUser(childData, user.id, tx);
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new ConflictError("Email is already registered");
    }
    throw err;
  }
}

export async function getChildById(
  userId: string,
  childId: string,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);
  return child;
}

export async function updateChild(
  userId: string,
  childId: string,
  data: UpdateChildInput,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);

  const wantsCredentialChange = data.email || data.password;

  const childProfileData = {
    name: data.name,
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
    grade: data.grade,
  };

  if (!wantsCredentialChange) {
    return repo.updateChildById(childId, childProfileData);
  }

  // Creating new credentials — both email and password required
  if (!child.userId) {
    if (!data.email || !data.password) {
      throw new ValidationError(
        "Both email and password are required to create a child account",
      );
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const user = await hashAndCreateChildUser(
          data.email!,
          data.password!,
          tx,
        );
        await repo.updateChildById(childId, childProfileData, tx);
        return repo.linkUserToChild(childId, user.id, tx);
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new ConflictError("Email is already registered");
      }
      throw err;
    }
  }

  // Editing existing credentials
  try {
    return await prisma.$transaction(async (tx) => {
      const credentialUpdate: { email?: string; passwordHash?: string } = {};

      if (data.email) {
        credentialUpdate.email = data.email.toLowerCase();
      }
      if (data.password) {
        credentialUpdate.passwordHash = await bcrypt.hash(
          data.password,
          Number(process.env.BCRYPT_ROUNDS ?? 12),
        );
      }

      await repo.updateUserCredentials(child.userId!, credentialUpdate, tx);
      return repo.updateChildById(childId, childProfileData, tx);
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new ConflictError("Email is already registered");
    }
    throw err;
  }
}

export async function setChildEnrolledSubjects(
  userId: string,
  childId: string,
  data: SetChildEnrolledSubjectsInput,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  const subjectIds = Array.from(new Set(data.subjectIds));
  return repo.updateChildById(childId, { enrolledSubjects: subjectIds });
}

export async function addChildEnrolledSubject(
  userId: string,
  childId: string,
  data: MutateChildEnrolledSubjectInput,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  const subjectIds = Array.from(
    new Set([...child.enrolledSubjects, data.subjectId]),
  );
  return repo.updateChildById(childId, { enrolledSubjects: subjectIds });
}

export async function removeChildEnrolledSubject(
  userId: string,
  childId: string,
  data: MutateChildEnrolledSubjectInput,
): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  const subjectIds = child.enrolledSubjects.filter(
    (id) => id !== data.subjectId,
  );
  return repo.updateChildById(childId, { enrolledSubjects: subjectIds });
}

export async function deleteChild(
  userId: string,
  childId: string,
): Promise<void> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);

  const upcomingSessions = await repo.countUpcomingSessionsForChild(childId);
  if (upcomingSessions > 0) {
    throw new DomainError("Cannot delete child with upcoming sessions");
  }

  const unpaidInvoices = await repo.countUnpaidInvoicesForParent(parent.id);
  if (unpaidInvoices > 0) {
    throw new DomainError("Cannot delete child while unpaid invoices exist");
  }

  await repo.softDeleteChild(childId);
}

export async function updateParentAvatar(
  userId: string,
  avatarUrl: string,
): Promise<ParentProfile> {
  await requireParent(userId);
  return repo.updateParentByUserId(userId, { avatarUrl });
}

export async function updateChildAvatar(
  userId: string,
  childId: string,
  avatarUrl: string,
) {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);
  return repo.updateChildById(childId, { avatarUrl });
}

export async function requestAccountDeletion(
  userId: string,
  reason?: string,
): Promise<ParentProfile> {
  await requireParent(userId);
  return repo.requestParentDeletion(userId, reason);
}

export async function assignLessonToChild(
  userId: string,
  childId: string,
  data: AssignChildLessonInput,
) {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  const lesson = await repo.findLessonById(data.lessonId);
  if (!lesson) {
    throw new NotFoundError("Lesson not found");
  }

  return repo.assignLessonToChild(childId, data.lessonId);
}

export async function listChildLessons(userId: string, childId: string) {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  return repo.listChildAssignedLessons(childId);
}

export async function removeLessonFromChild(
  userId: string,
  childId: string,
  lessonId: string,
): Promise<void> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  try {
    await repo.removeChildLessonAssignment(childId, lessonId);
  } catch {
    throw new NotFoundError("Assigned lesson not found");
  }
}

export async function getChildProgress(
  userId: string,
  childId: string,
): Promise<ChildProgress> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }
  ensureOwnership(child, parent.id);

  return repo.getChildProgress(childId);
}

export async function listFavoriteTutors(userId: string): Promise<string[]> {
  const parent = await requireParent(userId);
  return repo.getFavoriteTutorIds(parent.id);
}

export async function addFavoriteTutor(
  userId: string,
  tutorId: string,
): Promise<void> {
  const parent = await requireParent(userId);
  await repo.addFavoriteTutor(parent.id, tutorId);
}

export async function removeFavoriteTutor(
  userId: string,
  tutorId: string,
): Promise<void> {
  const parent = await requireParent(userId);
  await repo.removeFavoriteTutor(parent.id, tutorId);
}
