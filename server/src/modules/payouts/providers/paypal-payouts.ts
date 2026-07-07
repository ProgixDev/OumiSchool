import type { Payout } from "@prisma/client";

const BASE_URL =
  process.env.PAYPAL_BASE_URL ?? "https://api-m.sandbox.paypal.com";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}
let cachedToken: CachedToken | null = null;

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 30_000) {
    return cachedToken.accessToken;
  }
  const clientId = requireEnv("PAYPAL_CLIENT_ID");
  const secret = requireEnv("PAYPAL_CLIENT_SECRET");
  const basic = Buffer.from(`${clientId}:${secret}`).toString("base64");
  const res = await fetch(`${BASE_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    throw new Error(`PayPal auth failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  cachedToken = {
    accessToken: json.access_token,
    expiresAt: now + json.expires_in * 1000,
  };
  return json.access_token;
}

export interface PayPalBatchResult {
  batchId: string;
  estimatedFee: number; // cents
}

export async function createBatchPayout(
  payout: Payout,
  receiverEmail: string,
): Promise<PayPalBatchResult> {
  const token = await getAccessToken();
  const amountEuros = payout.amount.toFixed(2);
  const body = {
    sender_batch_header: {
      sender_batch_id: payout.id,
      email_subject: "Paiement OumiSchool",
      email_message: "Votre versement a été traité via PayPal.",
    },
    items: [
      {
        recipient_type: "EMAIL",
        amount: { value: amountEuros, currency: "EUR" },
        note: `Payout ${payout.id}`,
        sender_item_id: payout.id,
        receiver: receiverEmail,
      },
    ],
  };
  const res = await fetch(`${BASE_URL}/v1/payments/payouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`PayPal payout failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as {
    batch_header: { payout_batch_id: string };
  };
  const amountCents = Math.round(payout.amount * 100);
  // PayPal EU cross-border fee cap: 2% up to €20. Approximate; exact fee returned in webhook.
  const estimatedFee = Math.min(2000, Math.round(amountCents * 0.02));
  return {
    batchId: json.batch_header.payout_batch_id,
    estimatedFee,
  };
}

export interface PayPalBatchStatus {
  status: string; // SUCCESS | PENDING | PROCESSING | DENIED | CANCELED
  items: Array<{
    senderItemId: string;
    status: string;
    errorMessage?: string;
    feeCents?: number;
  }>;
}

export async function getBatchStatus(
  batchId: string,
): Promise<PayPalBatchStatus> {
  const token = await getAccessToken();
  const res = await fetch(`${BASE_URL}/v1/payments/payouts/${batchId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`PayPal status failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as {
    batch_header: { batch_status: string };
    items?: Array<{
      payout_item_id: string;
      transaction_status: string;
      errors?: { message?: string };
      payout_item: { sender_item_id: string };
      payout_item_fee?: { value: string };
    }>;
  };
  return {
    status: json.batch_header.batch_status,
    items: (json.items ?? []).map((item) => ({
      senderItemId: item.payout_item.sender_item_id,
      status: item.transaction_status,
      errorMessage: item.errors?.message,
      feeCents: item.payout_item_fee
        ? Math.round(parseFloat(item.payout_item_fee.value) * 100)
        : undefined,
    })),
  };
}

export async function verifyWebhookSignature(
  headers: {
    transmissionId: string;
    timestamp: string;
    transmissionSig: string;
    certUrl: string;
    authAlgo: string;
  },
  rawBody: string,
): Promise<boolean> {
  const token = await getAccessToken();
  const webhookId = requireEnv("PAYPAL_WEBHOOK_ID");
  const res = await fetch(
    `${BASE_URL}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: headers.authAlgo,
        cert_url: headers.certUrl,
        transmission_id: headers.transmissionId,
        transmission_sig: headers.transmissionSig,
        transmission_time: headers.timestamp,
        webhook_id: webhookId,
        webhook_event: JSON.parse(rawBody),
      }),
    },
  );
  if (!res.ok) return false;
  const json = (await res.json()) as { verification_status: string };
  return json.verification_status === "SUCCESS";
}
