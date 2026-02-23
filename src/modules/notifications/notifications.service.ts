import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { NotificationType } from "../../shared/constants/enums";
import * as repo from "./notifications.repo";
import { NotificationPayload, NotificationRecord } from "./notifications.types";

const VALID_NOTIFICATION_TYPES = new Set<string>(Object.values(NotificationType));

export async function createNotification(
  userId: string,
  type: string,
  payload: NotificationPayload
): Promise<NotificationRecord> {
  if (!VALID_NOTIFICATION_TYPES.has(type)) {
    throw new ForbiddenError(`Unsupported notification type: ${type}`);
  }

  return repo.createNotification({
    userId,
    type,
    payload,
  });
}

export async function listNotifications(userId: string): Promise<NotificationRecord[]> {
  return repo.findByUserId(userId);
}

export async function markAsRead(userId: string, id: string): Promise<NotificationRecord> {
  const notification = await repo.findById(id);
  if (!notification) {
    throw new NotFoundError("Notification not found");
  }

  if (notification.userId !== userId) {
    throw new ForbiddenError("You can only update your own notifications");
  }

  return repo.markAsRead(id);
}

export async function markAllAsRead(userId: string): Promise<void> {
  await repo.markAllAsReadForUser(userId);
}
