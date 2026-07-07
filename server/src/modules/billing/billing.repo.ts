import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const paymentInclude = {
  invoice: {
    include: {
      subscription: {
        include: {
          plan: true,
        },
      },
    },
  },
} satisfies Prisma.PaymentInclude;

export function findInvoiceById(invoiceId: string, db: DbClient = prisma) {
  return db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      payment: true,
      subscription: {
        include: {
          plan: true,
          parent: true,
        },
      },
    },
  });
}

export function markInvoicePaid(invoiceId: string, db: DbClient = prisma) {
  return db.invoice.update({ where: { id: invoiceId }, data: { paid: true } });
}

export function createPayment(
  data: Prisma.PaymentUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.payment.create({ data, include: paymentInclude });
}

export function listPaymentsByParentUserId(
  userId: string,
  db: DbClient = prisma,
) {
  return db.payment.findMany({
    where: {
      invoice: {
        subscription: {
          parent: {
            userId,
          },
        },
      },
    },
    include: paymentInclude,
    orderBy: { createdAt: "desc" },
  });
}
