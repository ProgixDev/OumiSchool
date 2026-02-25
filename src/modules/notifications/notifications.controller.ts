import { Request, Response } from "express";
import * as service from "./notifications.service";
import { sendSuccess } from "../../shared/utils/response";

export async function listNotifications(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listNotifications(req.user!.userId));
}
export async function markRead(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.markAsRead(req.user!.userId, req.params.id));
}
export async function markAllRead(req: Request, res: Response): Promise<void> {
  await service.markAllAsRead(req.user!.userId);
  sendSuccess(res, { message: "All notifications marked as read" });
}
