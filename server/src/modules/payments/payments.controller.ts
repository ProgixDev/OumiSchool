import { Request, Response } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { sendSuccess, sendCreated } from "../../shared/utils/response";
import * as service from "./payments.service";
import {
  CreateSessionIntentSchema,
  CreateResourceIntentSchema,
  CreateSubscriptionIntentSchema,
} from "./payments.types";
import { ValidationError } from "../../shared/errors/AppError";

export const getSubscriptionChangePreview = asyncHandler(
  async (req: Request, res: Response) => {
    const planId = req.query.planId as string | undefined;
    if (!planId) throw new ValidationError("planId query param is required");
    const result = await service.getSubscriptionChangePreview(
      req.user!,
      planId,
    );
    sendSuccess(res, result);
  },
);

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.getCustomer(req.user!);
  sendSuccess(res, result);
});

export const createSessionIntent = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = CreateSessionIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.errors[0]?.message ?? "Invalid input",
      );
    }
    const result = await service.createSessionIntent(req.user!, parsed.data);
    sendCreated(res, result);
  },
);

export const createResourceIntent = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = CreateResourceIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.errors[0]?.message ?? "Invalid input",
      );
    }
    const result = await service.createResourceIntent(req.user!, parsed.data);
    sendCreated(res, result);
  },
);

export const createSubscriptionIntent = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = CreateSubscriptionIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.errors[0]?.message ?? "Invalid input",
      );
    }
    const result = await service.createSubscriptionIntent(
      req.user!,
      parsed.data,
    );
    sendCreated(res, result);
  },
);

export const cancelSessionIntentHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await service.cancelSessionIntent(
      req.user!,
      req.params.sessionId,
    );
    sendSuccess(res, result);
  },
);

export const getOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.getOrder(req.user!, req.params.id);
  sendSuccess(res, result);
});

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const parentId = req.query.parentId as string | undefined;
  const result = await service.listOrders(req.user!, parentId);
  sendSuccess(res, result);
});

export const issueRefund = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.issueRefund(req.user!, req.params.id);
  sendSuccess(res, result);
});

export const stripeWebhook = asyncHandler(
  async (req: Request, res: Response) => {
    const sig = req.headers["stripe-signature"] as string;
    if (!sig) {
      res.status(400).json({ error: "Missing stripe-signature header" });
      return;
    }
    await service.handleStripeWebhook(req.body as Buffer, sig);
    res.json({ received: true });
  },
);
