import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError";
import {
  NotificationType,
  SubscriptionStatus,
} from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./billing.repo";
import * as notificationService from "../notifications/notifications.service";
import { CheckoutInput, PaymentRecord } from "./billing.types";

export async function processCheckout(
  userId: string,
  data: CheckoutInput,
): Promise<PaymentRecord> {
  const invoice = await repo.findInvoiceById(data.invoiceId);
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }

  if (invoice.subscription.parent.userId !== userId) {
    throw new ForbiddenError("Invoice does not belong to current parent");
  }

  if (invoice.paid || invoice.payment) {
    throw new ConflictError("Invoice already paid");
  }

  if (invoice.amount !== invoice.subscription.plan.price) {
    throw new ConflictError("Invoice amount does not match plan price");
  }

  const payment = await prisma.$transaction(async (tx) => {
    const created = await repo.createPayment(
      {
        invoiceId: invoice.id,
        amount: invoice.amount,
        method: data.method,
        reference: data.reference,
      },
      tx,
    );

    await repo.markInvoicePaid(invoice.id, tx);

    if (invoice.subscription.status !== SubscriptionStatus.CANCELLED) {
      await tx.subscription.update({
        where: { id: invoice.subscriptionId },
        data: { status: SubscriptionStatus.ACTIVE },
      });
    }

    return created;
  });

  await notificationService.createNotification(
    userId,
    NotificationType.PAYMENT_RECEIVED,
    {
      invoiceId: invoice.id,
      paymentId: payment.id,
      amount: payment.amount,
    },
  );

  return payment;
}

export async function listPayments(userId: string): Promise<PaymentRecord[]> {
  const parent = await prisma.parent.findUnique({ where: { userId } });
  if (!parent) {
    throw new NotFoundError("Parent profile not found");
  }

  return repo.listPaymentsByParentUserId(userId);
}
