import bcrypt from "bcryptjs";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  AccountStatus,
  NotificationType,
  ResourceStatus,
  TutorApprovalStatus,
  UserRole,
} from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./admin.repo";
import * as notificationService from "../notifications/notifications.service";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function derivePaymentStatus(
  invoices: Array<{ paid: boolean; createdAt: Date }>,
  subscription?: { status: string; expiresAt: Date } | null,
): "paid" | "pending" | "overdue" | "unpaid" {
  if (subscription) {
    const isActive =
      subscription.status === "ACTIVE" &&
      new Date(subscription.expiresAt) > new Date();
    if (isActive) return "paid";
    if (subscription.status === "INACTIVE") {
      const daysSinceCreation =
        (Date.now() - new Date(subscription.expiresAt).getTime()) / 86_400_000;
      return daysSinceCreation > 0 ? "overdue" : "pending";
    }
  }
  if (invoices.length === 0) return "unpaid";
  const latest = invoices[0];
  if (latest.paid) return "paid";
  const daysSince = (Date.now() - latest.createdAt.getTime()) / 86_400_000;
  return daysSince > 30 ? "overdue" : "pending";
}

// ─── Overview ─────────────────────────────────────────────────────────────────

export async function getOverviewMetrics() {
  const [
    users,
    totalTutors,
    approvedTutors,
    pendingApprovals,
    activeParents,
    enrolledStudents,
    resourceCount,
    activeSubscriptions,
    sessions,
    classesToday,
    classesScheduledPerDay,
    activeSessions,
    revenueSummary,
    recentActivity,
    upcomingClasses,
    satisfactionRate,
  ] = await Promise.all([
    repo.countUsers(),
    repo.countAllTutors(),
    repo.countTutors(),
    repo.countPendingTutors(),
    repo.countActiveParents(),
    repo.countStudents(),
    repo.countResources(),
    repo.countActiveSubscriptions(),
    repo.countSessions(),
    repo.countSessionsToday(),
    repo.getClassesScheduledPerDay(7),
    repo.countActiveSessions(),
    repo.aggregateRevenueSummary(),
    repo.findRecentActivity(8),
    repo.findUpcomingClasses(5),
    repo.computePlatformSatisfactionRate(),
  ]);

  const classesYesterday =
    classesScheduledPerDay.length >= 2
      ? classesScheduledPerDay[classesScheduledPerDay.length - 2].count
      : 0;
  const classesTodayTrend = classesToday - classesYesterday;

  return {
    users,
    totalTutors,
    approvedTutors,
    pendingApprovals,
    activeParents,
    enrolledStudents,
    resourceCount,
    activeSubscriptions,
    sessions,
    classesToday,
    classesTodayTrend,
    classesScheduledPerDay,
    activeSessions,
    revenueSummary,
    satisfactionRate,
    recentActivity: recentActivity.map((s) => ({
      sessionId: s.id,
      status: s.status,
      tutorName:
        `${s.tutor.firstName ?? ""} ${s.tutor.lastName ?? ""}`.trim() ||
        s.tutor.user.email,
      childName: s.child.name,
      startTime: s.startTime,
      updatedAt: s.updatedAt,
    })),
    upcomingClasses: upcomingClasses.map((s) => ({
      sessionId: s.id,
      tutorName:
        `${s.tutor.firstName ?? ""} ${s.tutor.lastName ?? ""}`.trim() ||
        s.tutor.user.email,
      childName: s.child.name,
      subjectId: s.subjectId,
      startTime: s.startTime,
      endTime: s.endTime,
      studentsCount:
        s.sessionChildren.length > 0 ? s.sessionChildren.length : 1,
    })),
  };
}

// ─── Tutors ───────────────────────────────────────────────────────────────────

export async function listAllTutors() {
  return repo.findAllTutorsEnriched();
}

export async function listPendingTutors() {
  return repo.findPendingTutors();
}

export async function getTutorDetail(id: string) {
  const tutor = await repo.findTutorByIdForAdmin(id);
  if (!tutor) throw new NotFoundError("Tutor not found");
  return tutor;
}

export async function updateTutorStatus(id: string, status: string) {
  return repo.updateTutorApproval(id, status);
}

export async function approveTutor(id: string) {
  const tutor = await repo.updateTutorApproval(
    id,
    TutorApprovalStatus.APPROVED,
  );
  if (!tutor) throw new NotFoundError("Tutor not found");

  void notificationService.createNotification(
    tutor.userId,
    NotificationType.TUTOR_APPROVED,
    { tutorId: id },
  );

  return tutor;
}

export async function rejectTutor(id: string) {
  const tutor = await repo.updateTutorApproval(
    id,
    TutorApprovalStatus.REJECTED,
  );
  if (!tutor) throw new NotFoundError("Tutor not found");

  void notificationService.createNotification(
    tutor.userId,
    NotificationType.TUTOR_REJECTED,
    { tutorId: id },
  );

  return tutor;
}

export async function deactivateTutor(id: string) {
  return updateTutorStatus(id, TutorApprovalStatus.DEACTIVATED);
}

// ─── Parents ──────────────────────────────────────────────────────────────────

function computeTotalPayments(
  invoices: Array<{ paid: boolean; payment?: { amount: number } | null }>,
): number {
  return invoices
    .filter((inv) => inv.paid && inv.payment)
    .reduce((sum, inv) => sum + (inv.payment?.amount ?? 0), 0);
}

export async function listAllParents() {
  const parents = await repo.findAllParents();
  return parents.map((p) => ({
    ...p,
    planId: p.subscription?.planId ?? null,
    monthlyFee: p.subscription?.plan?.price ?? null,
    paymentStatus: derivePaymentStatus(
      p.subscription?.invoices ?? [],
      p.subscription,
    ),
    totalPayments: computeTotalPayments(p.subscription?.invoices ?? []),
  }));
}

export async function getParentDetail(id: string) {
  const parent = await repo.findParentByIdForAdmin(id);
  if (!parent) throw new NotFoundError("Parent not found");
  return {
    ...parent,
    planId: parent.subscription?.planId ?? null,
    monthlyFee: parent.subscription?.plan?.price ?? null,
    paymentStatus: derivePaymentStatus(
      parent.subscription?.invoices ?? [],
      parent.subscription,
    ),
    totalPayments: computeTotalPayments(parent.subscription?.invoices ?? []),
  };
}

export async function updateParentStatus(id: string, status: string) {
  if (status !== AccountStatus.ACTIVE && status !== AccountStatus.SUSPENDED) {
    throw new ValidationError("Invalid parent status");
  }

  const parent = await prisma.parent.findUnique({ where: { id } });
  if (!parent) throw new NotFoundError("Parent not found");

  return repo.updateUserStatus(parent.userId, status);
}

// ─── Students ─────────────────────────────────────────────────────────────────

export async function listStudents() {
  const students = await repo.findAllStudents();

  return students.map((s) => {
    return {
      ...s,
      parentName: `${s.parent.firstName} ${s.parent.lastName}`,
      enrolledSubjects: s.enrolledSubjects,
      avgScore: s.avgScore,
      attendanceRate: s.attendanceRate,
    };
  });
}

// ─── Students (admin lifecycle) ───────────────────────────────────────────────

export async function getStudentDetail(id: string) {
  const student = await repo.findStudentById(id);
  if (!student) throw new NotFoundError("Student not found");
  return {
    ...student,
    parentName: `${student.parent.firstName} ${student.parent.lastName}`.trim(),
  };
}

export async function deactivateStudent(id: string) {
  const student = await repo.findStudentById(id);
  if (!student) throw new NotFoundError("Student not found");
  if (student.deletedAt)
    throw new ValidationError("Student is already deactivated");
  return repo.deactivateStudent(id);
}

export async function reactivateStudent(id: string) {
  const student = await repo.findStudentById(id);
  if (!student) throw new NotFoundError("Student not found");
  return repo.reactivateStudent(id);
}

export async function createAdminStudent(data: {
  parentId: string;
  name: string;
  grade: string;
  dateOfBirth?: string;
}) {
  const parent = await prisma.parent.findUnique({
    where: { id: data.parentId },
  });
  if (!parent) throw new NotFoundError("Parent not found");
  const dateOfBirth = data.dateOfBirth
    ? new Date(data.dateOfBirth)
    : new Date();
  return prisma.child.create({
    data: {
      parentId: data.parentId,
      name: data.name,
      grade: data.grade,
      dateOfBirth,
    },
    include: { parent: { include: { user: true } } },
  });
}

// ─── Admin-managed user creation ──────────────────────────────────────────────

export async function createAdminTutor(data: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  experience?: string;
  password?: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: data.email },
  });
  if (existing) throw new ConflictError("Email is already registered");

  const rawPassword = data.password ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(
    rawPassword,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        role: UserRole.TUTOR,
        status: AccountStatus.ACTIVE,
        emailVerified: true,
      },
    });
    const tutor = await tx.tutor.create({
      data: {
        userId: user.id,
        firstName: data.firstName ?? null,
        lastName: data.lastName ?? null,
        experience: data.experience ?? null,
        hourlyRate: 0,
        approvalStatus: TutorApprovalStatus.PENDING,
      },
      include: { user: true },
    });
    return tutor;
  });
}

export async function createAdminParent(data: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password?: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: data.email },
  });
  if (existing) throw new ConflictError("Email is already registered");

  const rawPassword = data.password ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(
    rawPassword,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        role: UserRole.PARENT,
        status: AccountStatus.ACTIVE,
        emailVerified: true,
      },
    });
    const parent = await tx.parent.create({
      data: {
        userId: user.id,
        firstName: data.firstName,
        lastName: data.lastName,
        notes: null,
      },
      include: { user: true },
    });
    return parent;
  });
}

// ─── Resources ────────────────────────────────────────────────────────────────

export async function listAllResources() {
  return repo.findAllResources();
}

export async function getResourceDetail(id: string) {
  const resource = await repo.findResourceById(id);
  if (!resource) throw new NotFoundError("Resource not found");
  return resource;
}

export async function updateResourceStatus(id: string, status: string) {
  if (
    status !== ResourceStatus.DRAFT &&
    status !== ResourceStatus.PUBLISHED &&
    status !== ResourceStatus.ARCHIVED
  ) {
    throw new ValidationError("Invalid resource status");
  }

  const resource = await repo.findResourceById(id);
  if (!resource) throw new NotFoundError("Resource not found");

  return repo.updateResourceStatus(id, status);
}

export async function archiveResource(id: string) {
  const resource = await repo.findResourceById(id);
  if (!resource) throw new NotFoundError("Resource not found");

  if (resource.status === ResourceStatus.ARCHIVED && resource.deletedAt) {
    return resource;
  }

  return repo.archiveResource(id);
}

export async function getResourceActivity(id: string) {
  const resource = await repo.findResourceById(id);
  if (!resource) throw new NotFoundError("Resource not found");

  if (resource.isPaid) {
    const orders = await repo.findOrdersByResourceId(id);
    return {
      type: "orders" as const,
      entries: orders.map((o) => ({
        id: o.id,
        email: o.parent.user.email,
        amount: o.items.reduce((sum, i) => sum + i.unitAmount * i.quantity, 0),
        status: o.status,
        date: o.createdAt,
      })),
    };
  }

  const entries = await repo.findLibraryEntriesByResourceId(id);
  return {
    type: "library" as const,
    entries: entries.map((e) => ({
      id: e.id,
      email: e.parent.user.email,
      date: e.createdAt,
    })),
  };
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export async function getCommission() {
  const setting = await repo.getOrCreatePlatformSetting();
  return { commissionPct: setting.commissionPct };
}

export async function updateCommission(pct: number) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 1) {
    throw new ValidationError("commissionPct must be between 0 and 1");
  }
  return repo.updateCommissionPct(pct);
}

// ─── Payouts ─────────────────────────────────────────────────────────────────

export async function listPayouts() {
  return repo.findAllPayouts();
}

export async function createTutorPayout(
  tutorId: string,
  data: {
    amount: number;
    method: string;
    reference?: string;
    periodStart?: string;
    periodEnd?: string;
    paidAt?: string;
    status: string;
  },
) {
  const tutor = await repo.findTutorByIdForAdmin(tutorId);
  if (!tutor) throw new NotFoundError("Tutor not found");
  return repo.createTutorPayout({
    tutorId,
    amount: data.amount,
    method: data.method,
    reference: data.reference,
    periodStart: data.periodStart ? new Date(data.periodStart) : undefined,
    periodEnd: data.periodEnd ? new Date(data.periodEnd) : undefined,
    paidAt: data.paidAt ? new Date(data.paidAt) : undefined,
    status: data.status ?? "RECORDED",
  });
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export async function listOrders() {
  return repo.findAllOrders();
}

export async function listOrdersByParent(parentId: string) {
  return repo.findOrdersByParentId(parentId);
}

// ─── Plans ─────────────────────────────────────────────────────────────────

export async function listPlans() {
  return repo.getAllPlans();
}

export async function getPlan(id: string) {
  const plan = await repo.getPlanById(id);
  if (!plan) throw new NotFoundError("Plan not found");
  return plan;
}

export async function createPlan(data: {
  name: string;
  price: number;
  description?: string;
  features: string[];
  maxChildren: number | null;
  includesFreeResources?: boolean;
  includesPaidResources?: boolean;
  maxResourceDownloads?: number;
  hasPrioritySupport?: boolean;
  hasAdvancedAnalytics?: boolean;
}) {
  if (!data.name || data.name.trim().length === 0) {
    throw new ValidationError("Le nom du plan est requis");
  }
  if (data.price < 0) {
    throw new ValidationError("Le prix doit être positif");
  }
  if (data.maxChildren !== null && data.maxChildren < 1) {
    throw new ValidationError(
      "Le nombre d'enfants doit être positif ou null (illimité)",
    );
  }
  if (
    data.maxResourceDownloads !== undefined &&
    data.maxResourceDownloads < 0
  ) {
    throw new ValidationError("Le nombre de téléchargements doit être positif");
  }
  return repo.createPlan(data);
}

export async function updatePlan(
  id: string,
  data: {
    name?: string;
    price?: number;
    description?: string;
    features?: string[];
    maxChildren?: number | null;
    isActive?: boolean;
    includesFreeResources?: boolean;
    includesPaidResources?: boolean;
    maxResourceDownloads?: number;
    hasPrioritySupport?: boolean;
    hasAdvancedAnalytics?: boolean;
  },
) {
  const existing = await repo.getPlanById(id);
  if (!existing) throw new NotFoundError("Plan not found");

  if (data.price !== undefined && data.price < 0) {
    throw new ValidationError("Le prix doit être positif");
  }
  if (
    data.maxChildren !== undefined &&
    data.maxChildren !== null &&
    data.maxChildren < 1
  ) {
    throw new ValidationError(
      "Le nombre d'enfants doit être positif ou null (illimité)",
    );
  }
  if (
    data.maxResourceDownloads !== undefined &&
    data.maxResourceDownloads < 0
  ) {
    throw new ValidationError("Le nombre de téléchargements doit être positif");
  }

  return repo.updatePlan(id, data);
}

export async function deletePlan(id: string) {
  const existing = await repo.getPlanById(id);
  if (!existing) throw new NotFoundError("Plan not found");

  if (!existing.isActive) {
    return existing;
  }

  return repo.deletePlan(id);
}

export async function reactivatePlan(id: string) {
  const existing = await repo.getPlanById(id);
  if (!existing) throw new NotFoundError("Plan not found");

  if (existing.isActive) {
    return existing;
  }

  return repo.reactivatePlan(id);
}
