import {
  NotFoundError,
  ForbiddenError,
  DomainError,
  ValidationError,
} from "../../shared/errors/AppError";
import { SubscriptionStatus } from "../../shared/constants/enums";
import { Prisma } from "@prisma/client";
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
      `Vous avez atteint le nombre maximum d'enfants (${plan.maxChildren}) pour votre plan "${plan.name}". Veuillez升级 votre plan pour ajouter plus d'enfants.`
    );
  }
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

  return repo.createChild({
    parentId: parent.id,
    name: data.name,
    dateOfBirth: new Date(data.dateOfBirth),
    grade: data.grade,
    avgScore: 0,
    attendanceRate: 0,
    enrolledSubjects: [],
  });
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

  return repo.updateChildById(childId, {
    name: data.name,
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
    grade: data.grade,
  });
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
