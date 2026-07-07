import { Request, Response } from "express";
import * as service from "./billing.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function checkout(req: Request, res: Response): Promise<void> {
  sendCreated(res, await service.processCheckout(req.user!.userId, req.body));
}
export async function listPayments(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPayments(req.user!.userId));
}
