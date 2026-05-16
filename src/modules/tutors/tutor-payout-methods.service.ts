import { Prisma } from "@prisma/client";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { prisma } from "../../shared/db/prisma";
import { encryptField } from "../../shared/crypto/field-encryption";
import { isPaypalEnabled } from "../payouts/payouts.types";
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

/**
 * Public-safe view of a tutor's accepted payout methods, exposed to parents
 * browsing the tutor profile. Strips `accountDetails` and any sensitive fields.
 */
export async function listPublicPayoutMethods(tutorId: string) {
  const methods = await prisma.tutorPayoutMethod.findMany({
    where: { tutorId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      type: true,
      label: true,
      isDefault: true,
      createdAt: true,
    },
  });
  return methods;
}

export async function createPayoutMethod(
  userId: string,
  data: CreateTutorPayoutMethodInput,
) {
  const tutor = await prisma.tutor.findUnique({ where: { userId } });
  if (!tutor) throw new ForbiddenError("Tutor profile not found");

  let accountDetails: Prisma.InputJsonValue | typeof Prisma.JsonNull =
    Prisma.JsonNull;

  if (data.type === "stripe_connect") {
    if (tutor.stripeConnectStatus !== "active") {
      throw new ValidationError(
        "Terminez l'intégration Stripe avant d'ajouter ce moyen de versement",
      );
    }
  } else {
    // paypal
    if (!isPaypalEnabled()) {
      throw new ValidationError(
        "Les versements PayPal sont temporairement désactivés",
      );
    }
    accountDetails = {
      emailCiphertext: encryptField(data.accountDetails.email),
    };
  }

  return prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.tutorPayoutMethod.updateMany({
        where: { tutorId: tutor.id, isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.tutorPayoutMethod.create({
      data: {
        tutorId: tutor.id,
        type: data.type,
        label: data.label,
        accountDetails,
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
