import { Request, Response } from "express";
import * as service from "./notifications.service";
import { sendSuccess } from "../../shared/utils/response";
import { getPushContent } from "../../shared/utils/push";

export async function listNotifications(
  req: Request,
  res: Response,
): Promise<void> {
  const records = await service.listNotifications(req.user!.userId);
  const mapped = records.map((record) => {
    const { title, body } = getPushContent(
      record.type,
      (record.payload ?? {}) as Record<string, unknown>,
    );
    return {
      id: record.id,
      userId: record.userId,
      type: record.type,
      title,
      body,
      data: record.payload,
      readAt: record.read ? record.createdAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
    };
  });
  sendSuccess(res, mapped);
}
export async function markRead(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.markAsRead(req.user!.userId, req.params.id));
}
export async function markAllRead(req: Request, res: Response): Promise<void> {
  await service.markAllAsRead(req.user!.userId);
  sendSuccess(res, { message: "All notifications marked as read" });
}
export async function dismissNotification(
  req: Request,
  res: Response,
): Promise<void> {
  await service.dismissNotification(req.user!.userId, req.params.id);
  sendSuccess(res, { message: "Notification dismissed" });
}
