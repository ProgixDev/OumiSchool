import Expo, { ExpoPushMessage } from "expo-server-sdk";

// Singleton Expo client — access token is optional but removes rate-limit on free tier
const expo = new Expo({
  accessToken: process.env.EXPO_ACCESS_TOKEN ?? undefined,
});

// ---------------------------------------------------------------------------
// Content templates
// Map every NotificationType to a human-readable title + body.
// Payload fields are used where available for richer messages.
// ---------------------------------------------------------------------------

export interface PushContent {
  title: string;
  body: string;
}

export function getPushContent(
  type: string,
  payload: Record<string, unknown>,
): PushContent {
  switch (type) {
    // Sessions
    case "SESSION_REQUESTED":
      return {
        title: "New Booking Request",
        body: "A parent has requested a session with you",
      };
    case "SESSION_ACCEPTED":
      return {
        title: "Session Accepted ✓",
        body: "Your session request has been accepted by the tutor",
      };
    case "SESSION_REJECTED":
      return {
        title: "Session Not Accepted",
        body: "Your session request was declined by the tutor",
      };
    case "SESSION_CANCELLED":
      return {
        title: "Session Cancelled",
        body: "A session has been cancelled",
      };
    case "SESSION_COMPLETED":
      return {
        title: "Session Completed",
        body: "Your session has been marked as complete",
      };
    case "SESSION_REMINDER": {
      const minutes =
        typeof payload.minutesBefore === "number" ? payload.minutesBefore : 30;
      return {
        title: "Session Reminder",
        body: `Your session starts in ${minutes} minutes`,
      };
    }
    // Payments
    case "PAYMENT_RECEIVED":
      return {
        title: "Payment Confirmed",
        body: "Your payment was received successfully",
      };
    case "PAYMENT_FAILED":
      return {
        title: "Payment Failed",
        body: "Your payment could not be processed. Please update your payment method.",
      };
    case "ORDER_REFUNDED":
      return {
        title: "Refund Processed",
        body: "Your refund has been issued and should appear within 5–10 business days",
      };
    // Subscriptions
    case "SUBSCRIPTION_EXPIRING":
      return {
        title: "Subscription Expiring Soon",
        body: "Your OumiSchool subscription is about to expire. Renew to keep booking sessions.",
      };
    case "SUBSCRIPTION_EXPIRED":
      return {
        title: "Subscription Expired",
        body: "Your subscription has expired. Renew now to continue booking sessions.",
      };
    // Messaging
    case "NEW_MESSAGE": {
      const sender =
        typeof payload.senderName === "string" ? payload.senderName : null;
      return {
        title: sender ? `Message from ${sender}` : "New Message",
        body:
          typeof payload.preview === "string"
            ? payload.preview
            : "You have a new message",
      };
    }
    // Reviews
    case "REVIEW_RECEIVED":
      return {
        title: "New Review",
        body: "A parent has left you a review",
      };
    // Tutor account
    case "TUTOR_APPROVED":
      return {
        title: "Application Approved 🎉",
        body: "Congratulations! Your tutor application has been approved. You can now receive bookings.",
      };
    case "TUTOR_REJECTED":
      return {
        title: "Application Update",
        body: "Your tutor application was not approved at this time. Please contact support for details.",
      };
    default:
      return {
        title: "OumiSchool",
        body: "You have a new notification",
      };
  }
}

// ---------------------------------------------------------------------------
// Delivery
// Fire-and-forget — caller should NOT await this in the critical path.
// ---------------------------------------------------------------------------

export async function sendPushNotification(
  token: string,
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  if (!Expo.isExpoPushToken(token)) {
    console.warn(`[push] Invalid Expo push token: ${token}`);
    return;
  }

  const { title, body } = getPushContent(type, payload);

  const message: ExpoPushMessage = {
    to: token,
    sound: "default",
    title,
    body,
    data: { type, ...payload },
  };

  try {
    const chunks = expo.chunkPushNotifications([message]);
    for (const chunk of chunks) {
      const receipts = await expo.sendPushNotificationsAsync(chunk);
      for (const receipt of receipts) {
        if (receipt.status === "error") {
          console.error(
            `[push] Delivery error: ${receipt.message}`,
            receipt.details,
          );
        }
      }
    }
  } catch (err) {
    // Never throw — push failure must not affect the caller
    console.error("[push] Failed to send push notification:", err);
  }
}
