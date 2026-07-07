import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const reviewInclude = {
  parent: { select: { firstName: true, lastName: true } },
  child: { select: { name: true, grade: true } },
} satisfies Prisma.ReviewInclude;

export function findByTutor(tutorId: string, db: DbClient = prisma) {
  return db.review.findMany({
    where: { tutorId },
    include: reviewInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findBySession(sessionId: string, db: DbClient = prisma) {
  return db.review.findUnique({ where: { sessionId }, include: reviewInclude });
}

export function createReview(
  data: Prisma.ReviewUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.review.create({ data, include: reviewInclude });
}

export function aggregateRatingByTutor(tutorId: string, db: DbClient = prisma) {
  return db.review.aggregate({
    where: { tutorId },
    _avg: { rating: true },
    _count: { _all: true },
  });
}

export function updateTutorRating(
  tutorId: string,
  rating: number,
  reviewsCount: number,
  db: DbClient = prisma,
) {
  return db.tutor.update({
    where: { id: tutorId },
    data: { rating, reviewsCount },
  });
}
