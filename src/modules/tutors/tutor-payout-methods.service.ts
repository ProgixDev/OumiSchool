import { Prisma } from "@prisma/client";
import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/db/prisma";
import type { CreateTutorPayoutMethodInput } from "./tutor-payout-methods.types";

async function requireTutorId(userId: string): Promise<string> {
  const tutor = await prisma.tutor.findUnique({ where: { userId } });
  if (!tutor) throw new ForbiddenError("Tutor profile not found");
  return tutor.id;
}

export async function listPayoutMethods(userId: string) {
  const tutorId = await requireTutorId(userId);
  return prisma.tutorPayoutMethod.findMany({
    where: { tutorId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createPayoutMethod(
  userId: string,
  data: CreateTutorPayoutMethodInput,
) {
  const tutorId = await requireTutorId(userId);
  return prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.tutorPayoutMethod.updateMany({
        where: { tutorId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.tutorPayoutMethod.create({
      data: {
        tutorId,
        type: data.type,
        label: data.label,
        accountDetails: data.accountDetails
          ? (data.accountDetails as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        isDefault: data.isDefault,
      },
    });
  });
}

export async function deletePayoutMethod(userId: string, id: string) {
  const tutorId = await requireTutorId(userId);
  const { count } = await prisma.tutorPayoutMethod.deleteMany({
    where: { id, tutorId },
  });
  if (count === 0) {
    throw new NotFoundError("Payout method not found");
  }
}
