import { Request, Response } from "express";
import * as service from "./tutor-payout-methods.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";

export async function list(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPayoutMethods(req.user!.userId));
}

export async function create(req: Request, res: Response): Promise<void> {
  sendCreated(
    res,
    await service.createPayoutMethod(req.user!.userId, req.body),
  );
}

export async function remove(req: Request, res: Response): Promise<void> {
  await service.deletePayoutMethod(req.user!.userId, req.params.id);
  sendNoContent(res);
}

export async function publicList(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPublicPayoutMethods(req.params.id));
}
