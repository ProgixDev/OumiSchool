import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const authUserInclude = {
  parent: true,
  tutor: true,
  child: true,
} satisfies Prisma.UserInclude;

export function findUserByEmail(email: string, db: DbClient = prisma) {
  return db.user.findUnique({ where: { email }, include: authUserInclude });
}

export function findUserByEmailInsensitive(
  email: string,
  db: DbClient = prisma,
) {
  return db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    include: authUserInclude,
  });
}

export function findUserById(id: string, db: DbClient = prisma) {
  return db.user.findUnique({ where: { id }, include: authUserInclude });
}

export function createUser(
  data: {
    email: string;
    passwordHash: string;
    role: string;
    emailVerified?: boolean;
  },
  db: DbClient = prisma,
) {
  return db.user.create({ data, include: authUserInclude });
}

export function updateUserPassword(
  userId: string,
  passwordHash: string,
  db: DbClient = prisma,
) {
  return db.user.update({
    where: { id: userId },
    data: { passwordHash },
    include: authUserInclude,
  });
}

export function markUserEmailVerified(userId: string, db: DbClient = prisma) {
  return db.user.update({
    where: { id: userId },
    data: { emailVerified: true },
    include: authUserInclude,
  });
}

export function createParentProfile(
  userId: string,
  firstName: string,
  lastName: string,
  db: DbClient = prisma,
) {
  return db.parent.create({
    data: {
      userId,
      firstName,
      lastName,
    },
  });
}

export function createTutorProfile(
  userId: string,
  input: {
    firstName?: string;
    lastName?: string;
    bio?: string;
    hourlyRate?: number;
    subjects?: string[];
    languages?: string[];
    qualifications?: string[];
  },
  db: DbClient = prisma,
) {
  return db.tutor.create({
    data: {
      userId,
      firstName: input.firstName,
      lastName: input.lastName,
      hourlyRate: input.hourlyRate ?? 0,
      bio: input.bio,
      subjects: input.subjects ?? [],
      languages: input.languages ?? [],
      qualifications: input.qualifications ?? [],
    },
  });
}
