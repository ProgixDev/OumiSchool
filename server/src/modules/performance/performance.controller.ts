import { Request, Response } from "express";
import * as service from "./performance.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function getPerformance(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getChildPerformance(
      req.user!.userId,
      req.user!.role,
      req.params.childId,
    ),
  );
}

export async function listActivities(
  req: Request,
  res: Response,
): Promise<void> {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  sendSuccess(
    res,
    await service.listChildActivities(
      req.user!.userId,
      req.user!.role,
      req.params.childId,
      limit,
    ),
  );
}

export async function getRecommendations(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getRecommendations(
      req.user!.userId,
      req.user!.role,
      req.params.childId,
    ),
  );
}

export async function recordActivity(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(
    res,
    await service.recordActivity(
      req.user!.userId,
      req.user!.role,
      req.params.childId,
      req.body,
    ),
  );
}
