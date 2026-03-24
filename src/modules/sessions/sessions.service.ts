import { AuthPayload } from "../../middleware/auth.middleware";
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  AccountStatus,
  NotificationType,
  OrderStatus,
  SESSION_TRANSITIONS,
  SessionStatus,
  SubscriptionStatus,
  TutorApprovalStatus,
  UserRole,
} from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./sessions.repo";
import * as subscriptionRepo from "../subscriptions/subscriptions.repo";
import * as notificationService from "../notifications/notifications.service";
import { RequestSessionInput, SessionWithRelations } from "./sessions.types";
import { stripe } from "../../shared/utils/stripe";
import { assertWithinAvailabilityForTimezone } from "../../shared/utils/timezone";

type SessionSubjectInfo = {
  id: string;
  name: string;
  color: string;
  icon: string | null;
};

type SessionWithSubject = SessionWithRelations & {
  subject: SessionSubjectInfo | null;
};

function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return SESSION_TRANSITIONS[from]?.includes(to) ?? false;
}

async function attachSubjectsToSessions(
  sessions: SessionWithRelations[],
): Promise<SessionWithSubject[]> {
  const subjectIds = Array.from(
    new Set(sessions.map((session) => session.subjectId).filter(Boolean)),
  ) as string[];
  if (!subjectIds.length) {
    return sessions.map((session) => ({
      ...session,
      subject: null,
    }));
  }

  const subjects = await prisma.subject.findMany({
    where: { id: { in: subjectIds } },
    select: { id: true, name: true, color: true, icon: true },
  });
  const byId = new Map(subjects.map((subject) => [subject.id, subject]));

  return sessions.map((session) => ({
    ...session,
    subject: session.subjectId ? (byId.get(session.subjectId) ?? null) : null,
  }));
}

async function requireSession(id: string): Promise<SessionWithRelations> {
  const session = await repo.findSessionById(id);
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  return session;
}

function assertCanView(user: AuthPayload, session: SessionWithRelations): void {
  const authorized =
    user.role === UserRole.ADMIN ||
    (user.role === UserRole.PARENT && session.parent.userId === user.userId) ||
    (user.role === UserRole.TUTOR && session.tutor.userId === user.userId) ||
    (user.role === UserRole.CHILD && session.child.userId === user.userId);

  if (!authorized) {
    throw new ForbiddenError("You do not have access to this session");
  }
}

export async function listSessions(
  user: AuthPayload,
): Promise<SessionWithSubject[]> {
  const sessions = await repo.listSessionsByRole(user);
  return attachSubjectsToSessions(sessions);
}

export async function getSessionById(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  const session = await requireSession(id);
  assertCanView(user, session);
  const [enriched] = await attachSubjectsToSessions([session]);
  return enriched;
}

export async function requestSession(
  user: AuthPayload,
  data: RequestSessionInput,
): Promise<SessionWithSubject> {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can request sessions");
  }

  const startTime = new Date(data.startTime);
  const endTime = new Date(data.endTime);
  if (startTime >= endTime) {
    throw new ValidationError("startTime must be before endTime");
  }

  const parent = await prisma.parent.findUnique({
    where: { userId: user.userId },
    include: {
      user: true,
      children: true,
    },
  });
  if (!parent) {
    throw new NotFoundError("Parent profile not found");
  }

  if (parent.user.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Parent account is inactive");
  }

  const child = parent.children.find(
    (item) => item.id === data.childId && !item.deletedAt,
  );
  if (!child) {
    throw new ForbiddenError("Child does not belong to parent");
  }

  // For group sessions, validate any additional children also belong to this parent
  const allChildIds = Array.from(
    new Set([data.childId, ...(data.childrenIds ?? [])]),
  );
  if (data.type === "group" && allChildIds.length < 2) {
    throw new ValidationError(
      "Group sessions require at least one additional child in childrenIds",
    );
  }
  const invalidChild = allChildIds.find(
    (cid) => !parent.children.find((pc) => pc.id === cid && !pc.deletedAt),
  );
  if (invalidChild) {
    throw new ForbiddenError(`Child ${invalidChild} does not belong to parent`);
  }

  const subscription = await subscriptionRepo.findActiveSubscriptionByParentId(
    parent.id,
  );
  if (!subscription || subscription.status !== SubscriptionStatus.ACTIVE) {
    throw new ForbiddenError("Active subscription is required for booking");
  }

  const tutor = await prisma.tutor.findUnique({
    where: { id: data.tutorId },
    include: {
      user: true,
      availability: true,
    },
  });
  if (!tutor) {
    throw new NotFoundError("Tutor not found");
  }

  if (
    tutor.approvalStatus !== TutorApprovalStatus.APPROVED ||
    tutor.user.status !== AccountStatus.ACTIVE
  ) {
    throw new ForbiddenError("Tutor is not available for booking");
  }

  const bookingTimeZone = data.timezone || parent.timezone || "UTC";
  assertWithinAvailabilityForTimezone(
    tutor.availability,
    startTime,
    endTime,
    bookingTimeZone,
  );

  const hours = (endTime.getTime() - startTime.getTime()) / 3_600_000;
  const price = Number((hours * tutor.hourlyRate).toFixed(2));
  if (price <= 0) {
    throw new ValidationError("Calculated session price must be positive");
  }

  const session = await prisma.$transaction(async (tx) => {
    const overlaps = await repo.findOverlappingSessions(
      tutor.id,
      startTime,
      endTime,
      undefined,
      tx,
    );
    if (overlaps.length > 0) {
      throw new ConflictError("Session overlaps an existing booking");
    }

    const created = await repo.createSession(
      {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        startTime,
        endTime,
        status: SessionStatus.REQUESTED,
        price,
        subjectId: data.subjectId,
        seriesId: data.seriesId,
        lessonId: data.lessonId,
        mode: data.mode,
        type: data.type,
        recurring: data.recurring,
      },
      tx,
    );

    // Write SessionChild rows for group sessions
    if (allChildIds.length > 1) {
      await tx.sessionChild.createMany({
        data: allChildIds.map((cid) => ({
          sessionId: created.id,
          childId: cid,
        })),
        skipDuplicates: true,
      });
    }

    return created;
  });

  // Notify the tutor of the new booking request (outside the transaction)
  void notificationService.createNotification(
    tutor.user.id,
    NotificationType.SESSION_REQUESTED,
    { sessionId: session.id, parentId: parent.id },
  );

  const [enriched] = await attachSubjectsToSessions([session]);
  return enriched;
}

export async function acceptSession(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  if (user.role !== UserRole.TUTOR) {
    throw new ForbiddenError("Only tutors can accept sessions");
  }

  const session = await requireSession(id);
  if (session.tutor.userId !== user.userId) {
    throw new ForbiddenError("Only assigned tutor can accept session");
  }

  if (!canTransition(session.status as SessionStatus, SessionStatus.ACCEPTED)) {
    throw new DomainError("Invalid session state transition");
  }

  const updated = await repo.updateSessionById(id, {
    status: SessionStatus.ACCEPTED,
  });
  // Notify parent that tutor accepted — prompt them to pay
  void notificationService.createNotification(
    session.parent.userId,
    NotificationType.SESSION_PAYMENT_REQUIRED,
    { sessionId: updated.id, price: session.price },
  );

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}

export async function scheduleSession(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  const session = await requireSession(id);

  const isTutorOwner =
    user.role === UserRole.TUTOR && session.tutor.userId === user.userId;
  const isAdmin = user.role === UserRole.ADMIN;
  if (!isTutorOwner && !isAdmin) {
    throw new ForbiddenError(
      "Only assigned tutor or admin can schedule session",
    );
  }

  if (
    !canTransition(session.status as SessionStatus, SessionStatus.SCHEDULED)
  ) {
    throw new DomainError("Invalid session state transition");
  }

  // If transitioning from PENDING_PAYMENT, verify payment was received
  if (session.status === SessionStatus.PENDING_PAYMENT) {
    if (!session.orderId) {
      throw new DomainError("Cannot schedule session: no payment order found");
    }
    const order = await prisma.order.findUnique({
      where: { id: session.orderId },
    });
    if (!order || order.status !== "PAID") {
      throw new DomainError(
        "Cannot schedule session: payment not confirmed",
      );
    }
  }

  const updated = await repo.updateSessionById(id, {
    status: SessionStatus.SCHEDULED,
  });

  // Notify tutor that session is confirmed (payment received)
  void notificationService.createNotification(
    session.tutor.userId,
    NotificationType.SESSION_SCHEDULED,
    { sessionId: updated.id },
  );

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}

export async function rejectSession(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  if (user.role !== UserRole.TUTOR) {
    throw new ForbiddenError("Only tutors can reject sessions");
  }

  const session = await requireSession(id);
  if (session.tutor.userId !== user.userId) {
    throw new ForbiddenError("Only assigned tutor can reject session");
  }

  if (!canTransition(session.status as SessionStatus, SessionStatus.REJECTED)) {
    throw new DomainError("Invalid session state transition");
  }

  const updated = await repo.updateSessionById(id, {
    status: SessionStatus.REJECTED,
  });

  void notificationService.createNotification(
    session.parent.userId,
    NotificationType.SESSION_REJECTED,
    { sessionId: updated.id },
  );

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}

export async function cancelSession(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  const session = await requireSession(id);
  const isTutor =
    user.role === UserRole.TUTOR && session.tutor.userId === user.userId;
  const isParent =
    user.role === UserRole.PARENT && session.parent.userId === user.userId;
  if (!isTutor && !isParent && user.role !== UserRole.ADMIN) {
    throw new ForbiddenError("Not allowed to cancel this session");
  }

  if (
    !canTransition(session.status as SessionStatus, SessionStatus.CANCELLED)
  ) {
    throw new DomainError("Invalid session state transition");
  }

  let updated: SessionWithRelations;

  if (session.orderId) {
    const order = await prisma.order.findUnique({
      where: { id: session.orderId },
    });

    if (order?.stripePaymentIntentId && order.status === OrderStatus.PAID) {
      // Attempt refund BEFORE cancelling — fail loudly if refund fails
      try {
        await stripe.refunds.create({
          payment_intent: order.stripePaymentIntentId,
        });
      } catch {
        throw new DomainError(
          "Cancellation failed: unable to process refund. Please contact support.",
        );
      }

      // Refund succeeded — cancel session and mark order refunded atomically
      updated = await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.REFUNDED },
        });
        return repo.updateSessionById(
          id,
          { status: SessionStatus.CANCELLED, cancelledAt: new Date() },
          tx,
        );
      });
    } else {
      // Order exists but is not paid (e.g. PENDING) — cancel both
      updated = await prisma.$transaction(async (tx) => {
        if (order && order.status === OrderStatus.PENDING) {
          await tx.order.update({
            where: { id: order.id },
            data: { status: OrderStatus.CANCELLED },
          });
        }
        return repo.updateSessionById(
          id,
          { status: SessionStatus.CANCELLED, cancelledAt: new Date() },
          tx,
        );
      });
    }
  } else {
    // No order attached — simple cancellation
    updated = await repo.updateSessionById(id, {
      status: SessionStatus.CANCELLED,
      cancelledAt: new Date(),
    });
  }

  // Notify the other party about the cancellation
  if (isParent) {
    void notificationService.createNotification(
      session.tutor.userId,
      NotificationType.SESSION_CANCELLED,
      { sessionId: updated.id },
    );
  } else {
    void notificationService.createNotification(
      session.parent.userId,
      NotificationType.SESSION_CANCELLED,
      { sessionId: updated.id },
    );
  }

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}

export async function completeSession(
  user: AuthPayload,
  id: string,
): Promise<SessionWithSubject> {
  if (user.role !== UserRole.TUTOR) {
    throw new ForbiddenError("Only tutors can complete sessions");
  }

  const session = await requireSession(id);
  if (session.tutor.userId !== user.userId) {
    throw new ForbiddenError("Only assigned tutor can complete session");
  }

  const status = session.status as SessionStatus;
  if (!canTransition(status, SessionStatus.COMPLETED)) {
    throw new DomainError("Invalid session state transition");
  }

  // Sessions cannot be marked complete before they end (15-min grace period)
  const gracePeriodMs = 15 * 60 * 1000;
  if (Date.now() < new Date(session.endTime).getTime() - gracePeriodMs) {
    throw new DomainError(
      "Session cannot be completed before it ends.",
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const done = await repo.updateSessionById(
      id,
      {
        status: SessionStatus.COMPLETED,
        completedAt: new Date(),
      },
      tx,
    );

    const existing = await tx.revenue.findUnique({ where: { sessionId: id } });
    if (!existing) {
      const setting =
        (await tx.platformSetting.findFirst()) ??
        (await tx.platformSetting.create({ data: { commissionPct: 0.2 } }));
      const commission = Number(
        (done.price * setting.commissionPct).toFixed(2),
      );
      const net = Number((done.price - commission).toFixed(2));
      await tx.revenue.create({
        data: {
          tutorId: done.tutorId,
          sessionId: done.id,
          gross: done.price,
          commission,
          net,
        },
      });
    }

    const refreshed = await repo.findSessionById(id, tx);
    if (!refreshed) {
      throw new NotFoundError("Completed session not found");
    }

    return refreshed;
  });

  await notificationService.createNotification(
    session.parent.userId,
    NotificationType.SESSION_COMPLETED,
    { sessionId: updated.id },
  );

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}

export async function addMeetingLink(
  user: AuthPayload,
  id: string,
  meetingLink: string,
): Promise<SessionWithSubject> {
  if (user.role !== UserRole.TUTOR) {
    throw new ForbiddenError("Only tutors can add meeting links");
  }

  const session = await requireSession(id);
  if (session.tutor.userId !== user.userId) {
    throw new ForbiddenError("Only assigned tutor can add meeting link");
  }

  if (session.status !== SessionStatus.SCHEDULED) {
    throw new DomainError(
      "Meeting link can only be added to scheduled sessions",
    );
  }

  if (session.mode !== "online") {
    throw new DomainError("Meeting links are only for online sessions");
  }

  const updated = await repo.updateSessionById(id, { meetingLink });

  void notificationService.createNotification(
    session.parent.userId,
    NotificationType.SESSION_MEETING_LINK_ADDED,
    { sessionId: updated.id, meetingLink },
  );

  const [enriched] = await attachSubjectsToSessions([updated]);
  return enriched;
}
