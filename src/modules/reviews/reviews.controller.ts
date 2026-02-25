import { Request, Response } from "express";
import * as service from "./reviews.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function listTutorReviews(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listTutorReviews(req.params.tutorId));
}

export async function createReview(req: Request, res: Response): Promise<void> {
  sendCreated(res, await service.createReview(req.user!.userId, req.body));
}
