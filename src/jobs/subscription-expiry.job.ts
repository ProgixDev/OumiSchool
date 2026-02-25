import { prisma } from "../shared/db/prisma";
import {
  NotificationType,
  SubscriptionStatus,
} from "../shared/constants/enums";

const WARN_DAYS = 7; // notify when expiry is within this many days

async function notifyExpiringSubscriptions(): Promise<void> {
  const now = new Date();
  const cutoff = new Date(now.getTime() + WARN_DAYS * 24 * 60 * 60 * 1000);

  // Find active subscriptions expiring within the warning window
  // that don't already have an unread SUBSCRIPTION_EXPIRING notification
  // sent after the subscription was last renewed (simple: deduplicate by checking
  // notification within the last WARN_DAYS to avoid repeat spam).
  const expiring = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ACTIVE,
      expiresAt: { gt: now, lte: cutoff },
    },
    include: {
      parent: {
        include: { user: true },
      },
    },
  });

  for (const sub of expiring) {
    const userId = sub.parent.user.id;

    // Skip if we already sent a SUBSCRIPTION_EXPIRING notification in the past WARN_DAYS
    const recentlySent = await prisma.notification.findFirst({
      where: {
        userId,
        type: NotificationType.SUBSCRIPTION_EXPIRING,
        createdAt: {
          gte: new Date(now.getTime() - WARN_DAYS * 24 * 60 * 60 * 1000),
        },
      },
    });

    if (recentlySent) continue;

    await prisma.notification.create({
      data: {
        userId,
        type: NotificationType.SUBSCRIPTION_EXPIRING,
        payload: {
          subscriptionId: sub.id,
          expiresAt: sub.expiresAt.toISOString(),
          daysRemaining: Math.ceil(
            (sub.expiresAt.getTime() - now.getTime()) / 86_400_000,
          ),
        },
      },
    });

    console.log(
      `[scheduler] SUBSCRIPTION_EXPIRING sent to user ${userId} (sub ${sub.id})`,
    );
  }
}

const INTERVAL_MS = 24 * 60 * 60 * 1000; // run once a day

export function startSubscriptionExpiryJob(): void {
  // Run immediately on startup, then on a daily interval
  notifyExpiringSubscriptions().catch((err) =>
    console.error("[scheduler] subscription-expiry job failed:", err),
  );

  setInterval(() => {
    notifyExpiringSubscriptions().catch((err) =>
      console.error("[scheduler] subscription-expiry job failed:", err),
    );
  }, INTERVAL_MS);

  console.log("✅ Subscription-expiry scheduler started (interval: 24h)");
}
