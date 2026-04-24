import { Router, type Request, type Response } from "express";
import type Stripe from "stripe";
import { stripe } from "../../shared/utils/stripe";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import * as service from "./payouts.service";
import * as paypal from "./providers/paypal-payouts";
import { PayoutProvider } from "./payouts.types";

export const stripeWebhookRouter = Router();
export const paypalWebhookRouter = Router();

stripeWebhookRouter.post(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const sig = req.headers["stripe-signature"];
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret || !sig) {
      res.status(401).json({ error: "signature required" });
      return;
    }
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body as Buffer,
        sig as string,
        secret,
      );
    } catch (err) {
      res.status(400).json({
        error: `invalid signature: ${
          err instanceof Error ? err.message : "unknown"
        }`,
      });
      return;
    }

    const type = event.type as string;
    if (type === "account.updated") {
      const account = event.data.object as Stripe.Account;
      await service.syncStripeConnectByAccountId(account.id);
    } else if (
      type === "transfer.paid" ||
      type === "transfer.failed" ||
      type === "transfer.reversed"
    ) {
      const transfer = event.data.object as Stripe.Transfer;
      const payoutId =
        (transfer.metadata?.payoutId as string | undefined) ?? null;
      if (payoutId) {
        if (type === "transfer.paid") {
          await service.markPaid(payoutId, transfer.id);
        } else {
          await service.markFailed(
            payoutId,
            type === "transfer.reversed" ? "reversed" : "transfer failed",
          );
        }
      }
    }
    res.json({ received: true });
  }),
);

// ── PayPal ──────────────────────────────────────────────────────────────

interface PayPalEvent {
  event_type: string;
  resource?: {
    payout_batch_id?: string;
    payout_item?: { sender_item_id?: string };
    transaction_id?: string;
    payout_item_fee?: { value?: string };
    errors?: { message?: string };
    transaction_status?: string;
  };
}

paypalWebhookRouter.post(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const raw = req.body as Buffer;
    const transmissionId = req.header("paypal-transmission-id");
    const timestamp = req.header("paypal-transmission-time");
    const transmissionSig = req.header("paypal-transmission-sig");
    const certUrl = req.header("paypal-cert-url");
    const authAlgo = req.header("paypal-auth-algo");

    if (
      !transmissionId ||
      !timestamp ||
      !transmissionSig ||
      !certUrl ||
      !authAlgo
    ) {
      res.status(401).json({ error: "signature headers required" });
      return;
    }

    const rawBodyString = raw.toString("utf8");
    const verified = await paypal.verifyWebhookSignature(
      {
        transmissionId,
        timestamp,
        transmissionSig,
        certUrl,
        authAlgo,
      },
      rawBodyString,
    );
    if (!verified) {
      res.status(400).json({ error: "invalid signature" });
      return;
    }

    const event = JSON.parse(rawBodyString) as PayPalEvent;
    const senderItemId = event.resource?.payout_item?.sender_item_id;
    const batchId = event.resource?.payout_batch_id;
    const payoutId =
      senderItemId ??
      (batchId
        ? (
            await service.findPayoutByProviderRef(
              PayoutProvider.PAYPAL,
              batchId,
            )
          )?.id
        : null);

    if (!payoutId) {
      res.json({ received: true, ignored: true });
      return;
    }

    switch (event.event_type) {
      case "PAYMENT.PAYOUTS-ITEM.SUCCEEDED": {
        const feeEuros = event.resource?.payout_item_fee?.value
          ? parseFloat(event.resource.payout_item_fee.value)
          : 0;
        const feeCents = Math.round(feeEuros * 100);
        const ref = event.resource?.transaction_id ?? batchId ?? "paypal";
        await service.markPaid(payoutId, ref, feeCents);
        break;
      }
      case "PAYMENT.PAYOUTS-ITEM.FAILED":
      case "PAYMENT.PAYOUTS-ITEM.BLOCKED":
      case "PAYMENT.PAYOUTS-ITEM.RETURNED":
      case "PAYMENT.PAYOUTSBATCH.DENIED": {
        const reason =
          event.resource?.errors?.message ??
          event.resource?.transaction_status ??
          event.event_type;
        await service.markFailed(payoutId, reason);
        break;
      }
      default:
        break;
    }
    res.json({ received: true });
  }),
);
