import { Prisma } from "@prisma/client";

export type NotificationPayload = Prisma.InputJsonObject;

export type NotificationRecord = Prisma.NotificationGetPayload<{
  include: {
    user: true;
  };
}>;
