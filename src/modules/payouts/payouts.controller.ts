import type { Request, Response } from "express";
import * as service from "./payouts.service";
import { RequestPayoutSchema, ListPayoutsQuerySchema } from "./payouts.types";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function getStripeOnboarding(
  req: Request,
  res: Response,
): Promise<void> {
  const result = await service.getOrCreateStripeConnectAccount(
    req.user!.userId,
  );
  sendSuccess(res, { url: result.onboardingUrl });
}

export async function getStripeStatus(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getStripeConnectStatus(req.user!.userId));
}

export async function getBalance(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.computeAvailableBalance(req.user!.userId));
}

export async function requestMyPayout(
  req: Request,
  res: Response,
): Promise<void> {
  const body = RequestPayoutSchema.parse(req.body);
  sendCreated(
    res,
    await service.requestPayout(req.user!.userId, body.methodId),
  );
}

export async function cancelMyPayout(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.cancelPayout(req.user!.userId, req.params.id, {
      isAdmin: false,
    }),
  );
}

// ── Admin ────────────────────────────────────────────────────────────────

export async function adminList(req: Request, res: Response): Promise<void> {
  const query = ListPayoutsQuerySchema.parse(req.query);
  sendSuccess(res, await service.listPayouts(query));
}

export async function adminGetOne(req: Request, res: Response): Promise<void> {
  const payout = await service.getPayoutById(req.params.id);
  if (!payout) {
    res.status(404).json({ success: false, error: { message: "Not found" } });
    return;
  }
  sendSuccess(res, payout);
}

export async function adminApprove(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.approvePayout(req.params.id));
}

export async function adminCancel(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.cancelPayout(req.user!.userId, req.params.id, {
      isAdmin: true,
    }),
  );
}

export async function adminRetry(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.retryPayout(req.params.id));
}

export async function adminMarkPaid(
  req: Request,
  res: Response,
): Promise<void> {
  const { providerRef, providerFee } = (req.body ?? {}) as {
    providerRef?: string;
    providerFee?: number;
  };
  sendSuccess(
    res,
    await service.markPaid(
      req.params.id,
      providerRef?.trim() || "manual-reconciliation",
      providerFee,
    ),
  );
}
