import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/db/prisma";
import { CreatePaymentMethodInput } from "./payment-methods.types";

async function requireParentId(userId: string): Promise<string> {
  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) throw new ForbiddenError("Parent profile not found");
  return parent.id;
}

export async function listPaymentMethods(userId: string) {
  const parentId = await requireParentId(userId);
  return prisma.paymentMethod.findMany({
    where: { parentId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createPaymentMethod(
  userId: string,
  data: CreatePaymentMethodInput,
) {
  const parentId = await requireParentId(userId);

  return prisma.$transaction(async (tx) => {
    // If isDefault, unset existing defaults first
    if (data.isDefault) {
      await tx.paymentMethod.updateMany({
        where: { parentId },
        data: { isDefault: false },
      });
    }
    return tx.paymentMethod.create({
      data: {
        parentId,
        type: data.type,
        last4: data.last4,
        expiryDate: data.expiryDate,
        isDefault: data.isDefault,
      },
    });
  });
}

export async function deletePaymentMethod(userId: string, id: string) {
  const parentId = await requireParentId(userId);
  const method = await prisma.paymentMethod.findUnique({ where: { id } });
  if (!method || method.parentId !== parentId)
    throw new NotFoundError("Payment method not found");

  await prisma.paymentMethod.delete({ where: { id } });
}
