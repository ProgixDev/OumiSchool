import { Request, Response } from "express";
import * as service from "./subscriptions.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function listPlans(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPlans());
}
export async function createSubscription(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(
    res,
    await service.createSubscription(req.user!.userId, req.body),
  );
}
export async function getMySubscription(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getCurrentSubscription(req.user!.userId));
}
export async function cancelSubscription(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.cancelSubscription(req.user!.userId));
}
export async function listInvoices(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listInvoices(req.user!.userId));
}
