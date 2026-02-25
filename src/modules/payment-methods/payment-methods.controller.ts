import { Request, Response } from "express";
import * as service from "./payment-methods.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";

export async function list(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPaymentMethods(req.user!.userId));
}
export async function create(req: Request, res: Response): Promise<void> {
  sendCreated(
    res,
    await service.createPaymentMethod(req.user!.userId, req.body),
  );
}
export async function remove(req: Request, res: Response): Promise<void> {
  await service.deletePaymentMethod(req.user!.userId, req.params.id);
  sendNoContent(res);
}
