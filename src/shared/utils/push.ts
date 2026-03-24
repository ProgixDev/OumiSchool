import Expo, { ExpoPushMessage, ExpoPushTicket } from "expo-server-sdk";
import { prisma } from "../db/prisma";

const expo = new Expo({
  accessToken: process.env.EXPO_ACCESS_TOKEN ?? undefined,
});

// ---------------------------------------------------------------------------
// Content templates — French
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
    case "SESSION_REQUESTED":
      return {
        title: "Nouvelle demande de séance",
        body: "Un parent a demandé une séance avec vous",
      };
    case "SESSION_ACCEPTED":
      return {
        title: "Séance acceptée",
        body: "Votre demande de séance a été acceptée par le tuteur",
      };
    case "SESSION_PAYMENT_REQUIRED":
      return {
        title: "Séance approuvée — Paiement requis",
        body: "Le tuteur a accepté votre demande. Veuillez procéder au paiement pour confirmer la séance.",
      };
    case "SESSION_SCHEDULED":
      return {
        title: "Séance confirmée",
        body: "Le paiement a été reçu. La séance est maintenant programmée.",
      };
    case "SESSION_MEETING_LINK_ADDED":
      return {
        title: "Lien de réunion disponible",
        body: "Le tuteur a ajouté un lien de réunion pour votre séance en ligne.",
      };
    case "SESSION_REJECTED":
      return {
        title: "Séance non acceptée",
        body: "Votre demande de séance a été refusée par le tuteur",
      };
    case "SESSION_CANCELLED":
      return {
        title: "Séance annulée",
        body: "Une séance a été annulée",
      };
    case "SESSION_COMPLETED":
      return {
        title: "Séance terminée",
        body: "Votre séance a été marquée comme terminée",
      };
    case "SESSION_REMINDER": {
      const minutes =
        typeof payload.minutesBefore === "number" ? payload.minutesBefore : 30;
      return {
        title: "Rappel de séance",
        body: `Votre séance commence dans ${minutes} minutes`,
      };
    }
    case "PAYMENT_RECEIVED":
      return {
        title: "Paiement confirmé",
        body: "Votre paiement a bien été reçu",
      };
    case "PAYMENT_FAILED":
      return {
        title: "Paiement échoué",
        body: "Votre paiement n'a pas pu être traité. Veuillez mettre à jour votre moyen de paiement.",
      };
    case "ORDER_REFUNDED":
      return {
        title: "Remboursement effectué",
        body: "Votre remboursement a été émis et devrait apparaître sous 5 à 10 jours ouvrés",
      };
    case "SUBSCRIPTION_EXPIRING":
      return {
        title: "Abonnement bientôt expiré",
        body: "Votre abonnement OumiSchool est sur le point d'expirer. Renouvelez-le pour continuer à réserver des séances.",
      };
    case "SUBSCRIPTION_EXPIRED":
      return {
        title: "Abonnement expiré",
        body: "Votre abonnement a expiré. Renouvelez-le pour reprendre vos réservations.",
      };
    case "NEW_MESSAGE": {
      const sender =
        typeof payload.senderName === "string" ? payload.senderName : null;
      return {
        title: sender ? `Message de ${sender}` : "Nouveau message",
        body:
          typeof payload.preview === "string"
            ? payload.preview
            : "Vous avez reçu un nouveau message",
      };
    }
    case "REVIEW_RECEIVED":
      return {
        title: "Nouvel avis",
        body: "Un parent vous a laissé un avis",
      };
    case "TUTOR_APPROVED":
      return {
        title: "Candidature approuvée 🎉",
        body: "Félicitations ! Votre candidature en tant que tuteur a été approuvée. Vous pouvez désormais recevoir des réservations.",
      };
    case "TUTOR_REJECTED":
      return {
        title: "Mise à jour de candidature",
        body: "Votre candidature n'a pas été retenue pour le moment. Contactez le support pour plus d'informations.",
      };
    default:
      return {
        title: "OumiSchool",
        body: "Vous avez une nouvelle notification",
      };
  }
}

// ---------------------------------------------------------------------------
// Delivery
// Sends a push notification and checks the delivery receipt to handle
// DeviceNotRegistered errors (invalid / stale tokens).
// Fire-and-forget from the caller — this never throws.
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
    priority: "high",
    channelId: "default",
  };

  try {
    // Step 1 — send and collect tickets
    const chunks = expo.chunkPushNotifications([message]);
    const tickets: ExpoPushTicket[] = [];

    for (const chunk of chunks) {
      const chunkTickets = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...chunkTickets);
    }

    // Step 2 — collect receipt IDs from successful tickets
    const receiptIds: string[] = [];
    for (const ticket of tickets) {
      if (ticket.status === "error") {
        console.error(`[push] Ticket error: ${ticket.message}`, ticket.details);
        if (ticket.details?.error === "DeviceNotRegistered") {
          await clearStaleToken(token);
        }
        continue;
      }
      if (ticket.id) {
        receiptIds.push(ticket.id);
      }
    }

    if (receiptIds.length === 0) return;

    // Step 3 — fetch delivery receipts (Expo recommends doing this after a
    // short delay; here we do it in the same async chain since this is
    // fire-and-forget from the caller)
    const receiptChunks = expo.chunkPushNotificationReceiptIds(receiptIds);
    for (const chunk of receiptChunks) {
      const receipts = await expo.getPushNotificationReceiptsAsync(chunk);
      for (const [receiptId, receipt] of Object.entries(receipts)) {
        if (receipt.status === "error") {
          console.error(
            `[push] Receipt error for ${receiptId}: ${receipt.message}`,
            receipt.details,
          );
          if (receipt.details?.error === "DeviceNotRegistered") {
            await clearStaleToken(token);
          }
        }
      }
    }
  } catch (err) {
    console.error("[push] Failed to send push notification:", err);
  }
}

// ---------------------------------------------------------------------------
// Remove a stale / invalid push token so we don't keep sending to it
// ---------------------------------------------------------------------------
async function clearStaleToken(token: string): Promise<void> {
  try {
    await prisma.user.updateMany({
      where: { expoPushToken: token },
      data: { expoPushToken: null },
    });
    console.log(`[push] Cleared stale token: ${token}`);
  } catch (err) {
    console.error("[push] Failed to clear stale token:", err);
  }
}
