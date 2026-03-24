import { ForbiddenError, NotFoundError } from "../../shared/errors/AppError";
import { NotificationType } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import { sendPushNotification } from "../../shared/utils/push";
import * as repo from "./notifications.repo";
import { NotificationPayload, NotificationRecord } from "./notifications.types";

const VALID_NOTIFICATION_TYPES = new Set<string>(
  Object.values(NotificationType),
);

export async function createNotification(
  userId: string,
  type: string,
  payload: NotificationPayload,
): Promise<NotificationRecord> {
  if (!VALID_NOTIFICATION_TYPES.has(type)) {
    throw new ForbiddenError(`Unsupported notification type: ${type}`);
  }

  const notification = await repo.createNotification({ userId, type, payload });

  // Fire push in the background — never blocks or throws
  void sendPushToUser(userId, type, payload as Record<string, unknown>);

  return notification;
}

async function sendPushToUser(
  userId: string,
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { expoPushToken: true },
    });
    if (user?.expoPushToken) {
      await sendPushNotification(user.expoPushToken, type, payload);
    }
  } catch (err) {
    console.error("[push] Failed to look up push token for user:", userId, err);
  }
}

export async function listNotifications(
  userId: string,
): Promise<NotificationRecord[]> {
  return repo.findByUserId(userId);
}

export async function markAsRead(
  userId: string,
  id: string,
): Promise<NotificationRecord> {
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

export async function dismissNotification(
  userId: string,
  id: string,
): Promise<NotificationRecord> {
  const notification = await repo.findById(id);
  if (!notification) {
    throw new NotFoundError("Notification not found");
  }
  if (notification.userId !== userId) {
    throw new ForbiddenError("You can only dismiss your own notifications");
  }
  return repo.dismissNotification(id);
}
