import { Request, Response } from "express";
import * as service from "./revenue.service";
import { sendSuccess } from "../../shared/utils/response";

export async function getMyRevenue(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getTutorRevenueSummary(req.user!.userId));
}
export async function getSummary(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getPlatformRevenueSummary());
}
export async function getTutorRevenue(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorRevenueSummary(req.params.id));
}

export async function getMyRevenueBreakdown(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorRevenueBreakdown(req.user!.userId));
}

export async function getTutorRevenueBreakdown(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorRevenueBreakdown(req.params.id));
}

export async function getMyPayouts(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getTutorPayouts(req.user!.userId));
}

export async function getTutorPayouts(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorPayouts(req.params.id));
}

export async function createTutorPayout(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.createTutorPayout(req.params.id, req.body));
}

export async function listTutorsWithPendingPayouts(
  _req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listTutorsWithPendingPayouts());
}
