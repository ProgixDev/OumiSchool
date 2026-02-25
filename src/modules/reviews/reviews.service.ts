import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { NotificationType, SessionStatus } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./reviews.repo";
import * as notificationService from "../notifications/notifications.service";
import { CreateReviewInput } from "./reviews.types";

export async function listTutorReviews(tutorId: string) {
  const tutor = await prisma.tutor.findUnique({ where: { id: tutorId } });
  if (!tutor) throw new NotFoundError("Tutor not found");
  return repo.findByTutor(tutorId);
}

export async function createReview(userId: string, data: CreateReviewInput) {
  // Resolve parent
  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) throw new ForbiddenError("Only parents can submit reviews");

  // Validate child belongs to parent
  const child = await prisma.child.findFirst({
    where: { id: data.childId, parentId: parent.id, deletedAt: null },
  });
  if (!child)
    throw new ForbiddenError("Child not found or not owned by parent");

  // Validate tutor exists and is approved
  const tutor = await prisma.tutor.findUnique({ where: { id: data.tutorId } });
  if (!tutor || tutor.approvalStatus !== "APPROVED") {
    throw new NotFoundError("Tutor not found");
  }

  // If sessionId provided, validate the session is completed and links this tutor/child
  if (data.sessionId) {
    const session = await prisma.session.findUnique({
      where: { id: data.sessionId },
    });
    if (!session) throw new NotFoundError("Session not found");
    if (session.status !== SessionStatus.COMPLETED) {
      throw new ValidationError("Can only review a completed session");
    }
    if (session.tutorId !== data.tutorId || session.childId !== data.childId) {
      throw new ValidationError("Session does not match tutor and child");
    }
    // Prevent duplicate review for same session
    const existing = await repo.findBySession(data.sessionId);
    if (existing)
      throw new ConflictError("This session has already been reviewed");
  }

  const review = await prisma.$transaction(async (tx) => {
    const created = await repo.createReview(
      {
        tutorId: data.tutorId,
        parentId: parent.id,
        childId: data.childId,
        sessionId: data.sessionId,
        rating: data.rating,
        comment: data.comment,
      },
      tx,
    );

    // Recompute tutor rating
    const agg = await repo.aggregateRatingByTutor(data.tutorId, tx);
    const newRating = Math.round((agg._avg.rating ?? 0) * 10) / 10;
    await repo.updateTutorRating(data.tutorId, newRating, agg._count._all, tx);

    return created;
  });

  // Notify the tutor of the new review
  void notificationService.createNotification(
    tutor.userId,
    NotificationType.REVIEW_RECEIVED,
    { reviewId: review.id, tutorId: tutor.id, rating: data.rating },
  );

  return review;
}
