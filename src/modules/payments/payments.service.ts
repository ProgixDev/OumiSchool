import { AuthPayload } from "../../middleware/auth.middleware";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  NotificationType,
  OrderStatus,
  OrderType,
  SubscriptionStatus,
  UserRole,
} from "../../shared/constants/enums";

export interface SubscriptionChangePreview {
  isUpgrade: boolean;
  isDowngrade: boolean;
  currentPlanName: string;
  targetPlanName: string;
  currentPlanPrice: number;
  targetPlanPrice: number;
  daysRemaining: number;
  totalDays: number;
  creditCents: number;
  amountDueCents: number;
  newExpiresAt: string;
  gainedFeatures: string[];
  lostFeatures: string[];
}
import { prisma } from "../../shared/db/prisma";
import { stripe } from "../../shared/utils/stripe";
import { paymentsRepo as repo } from "./payments.repo";
import * as notificationService from "../notifications/notifications.service";
import * as repo2 from "../sessions/sessions.repo";
import {
  CreateResourceIntentInput,
  CreateSessionIntentInput,
  CreateSubscriptionIntentInput,
} from "./payments.types";

async function getOrCreateStripeCustomer(
  parent: NonNullable<Awaited<ReturnType<typeof repo.getParentByUserId>>>,
): Promise<string> {
  if (parent.stripeCustomerId) {
    return parent.stripeCustomerId;
  }
  const customer = await stripe.customers.create({
    email: parent.user.email,
    metadata: { parentId: parent.id },
  });
  await repo.findOrCreateStripeCustomer(parent.id, customer.id);
  return customer.id;
}

export async function getCustomer(user: AuthPayload) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can access payment customer");
  }
  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const customerId = await getOrCreateStripeCustomer(parent);

  const ephemeralKey = await stripe.ephemeralKeys.create(
    { customer: customerId },
    { apiVersion: "2026-01-28.clover" },
  );

  return {
    customerId,
    ephemeralKeySecret: ephemeralKey.secret,
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY!,
  };
}

export async function createSessionIntent(
  user: AuthPayload,
  data: CreateSessionIntentInput,
) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can pay for sessions");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  // Load the existing session (must be ACCEPTED by tutor)
  const session = await prisma.session.findUnique({
    where: { id: data.sessionId },
    include: {
      parent: true,
      tutor: { include: { user: true, availability: true } },
    },
  });
  if (!session) throw new NotFoundError("Session not found");
  if (session.parentId !== parent.id) {
    throw new ForbiddenError("Session does not belong to this parent");
  }
  if (session.status !== "ACCEPTED" && session.status !== "PENDING_PAYMENT") {
    throw new ValidationError(
      "Session must be accepted by tutor before payment",
    );
  }

  // If retrying from PENDING_PAYMENT, cancel the stale order first
  if (session.status === "PENDING_PAYMENT" && session.orderId) {
    const existingOrder = await prisma.order.findUnique({
      where: { id: session.orderId },
    });
    if (existingOrder && existingOrder.status === OrderStatus.PENDING) {
      throw new ConflictError(
        "A payment is already in progress for this session",
      );
    }
  }

  // Reject if session start time has already passed
  if (new Date(session.startTime) <= new Date()) {
    throw new ValidationError("Session start time has already passed");
  }

  // Re-check overlap (another session may have been booked since the request)
  const overlaps = await repo2.findOverlappingSessions(
    session.tutorId,
    session.startTime,
    session.endTime,
    session.id,
  );
  if (overlaps.length > 0) {
    throw new ConflictError("Session overlaps an existing booking");
  }

  const amountCents = Math.round(session.price * 100);
  const customerId = await getOrCreateStripeCustomer(parent);

  // Create order first so the PaymentIntent is born with the real orderId
  // in its metadata — this prevents the webhook from silently skipping if
  // it fires before a separate metadata update.
  const order = await prisma.$transaction(async (tx) => {
    const ord = await tx.order.create({
      data: {
        parentId: parent.id,
        type: OrderType.SESSION,
        status: OrderStatus.PENDING,
        amount: amountCents,
        items: {
          create: {
            description: `Session on ${session.startTime.toISOString()}`,
            unitAmount: amountCents,
            quantity: 1,
          },
        },
      },
    });
    await tx.session.update({
      where: { id: session.id },
      data: { status: "PENDING_PAYMENT", orderId: ord.id },
    });
    return ord;
  });

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: "cad",
    customer: customerId,
    automatic_payment_methods: { enabled: true },
    metadata: {
      orderId: order.id,
      orderType: OrderType.SESSION,
    },
  });

  // Link the PaymentIntent back to the order
  await prisma.order.update({
    where: { id: order.id },
    data: { stripePaymentIntentId: paymentIntent.id },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    orderId: order.id,
    sessionId: session.id,
    amount: amountCents,
  };
}

export async function createResourceIntent(
  user: AuthPayload,
  data: CreateResourceIntentInput,
) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can purchase resources");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const resource = await repo.getResourceById(data.resourceId);
  if (!resource || resource.status !== "PUBLISHED" || resource.deletedAt) {
    throw new NotFoundError("Resource not found");
  }
  if (!resource.isPaid || !resource.price) {
    throw new ValidationError("Resource is not a paid resource");
  }

  const alreadyOwned = await repo.hasEntitlement(parent.id, resource.id);
  if (alreadyOwned) {
    throw new ConflictError("Resource already purchased");
  }

  const isPlatformResource = resource.uploaderId
    ? await prisma.user
        .findUnique({ where: { id: resource.uploaderId } })
        .then((u) => u?.role === UserRole.ADMIN)
    : false;

  if (isPlatformResource) {
    const subscription = await prisma.subscription.findFirst({
      where: {
        parentId: parent.id,
        status: SubscriptionStatus.ACTIVE,
        expiresAt: { gt: new Date() },
      },
      include: { plan: true },
    });
    if (subscription?.plan.includesPaidResources) {
      throw new ConflictError(
        "Votre abonnement inclut déjà l'accès à cette ressource payante",
      );
    }
  }

  const customerId = await getOrCreateStripeCustomer(parent);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: resource.price,
    currency: "cad",
    customer: customerId,
    automatic_payment_methods: { enabled: true },
    metadata: { orderId: "", orderType: OrderType.RESOURCE },
  });

  const order = await repo.createResourceOrder({
    parentId: parent.id,
    resourceId: resource.id,
    amount: resource.price,
    stripePaymentIntentId: paymentIntent.id,
    description: resource.title,
  });

  await stripe.paymentIntents.update(paymentIntent.id, {
    metadata: { orderId: order.id, orderType: OrderType.RESOURCE },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    orderId: order.id,
    amount: resource.price,
  };
}

function computePlanFeatureLabels(plan: {
  maxChildren: number | null;
  includesFreeResources: boolean;
  includesPaidResources: boolean;
  maxResourceDownloads: number;
  hasPrioritySupport: boolean;
  hasAdvancedAnalytics: boolean;
}): Set<string> {
  const features = new Set<string>();
  if (plan.maxChildren === null) features.add("Enfants illimités");
  else if (plan.maxChildren === 1) features.add("1 enfant");
  else features.add(`Jusqu'à ${plan.maxChildren} enfants`);
  if (plan.includesFreeResources) features.add("Ressources gratuites");
  if (plan.includesPaidResources) features.add("Ressources payantes incluses");
  if (plan.maxResourceDownloads > 0)
    features.add(`${plan.maxResourceDownloads} téléchargements/mois`);
  if (plan.hasPrioritySupport) features.add("Support prioritaire");
  if (plan.hasAdvancedAnalytics) features.add("Analytics avancés");
  return features;
}

export async function getSubscriptionChangePreview(
  user: AuthPayload,
  targetPlanId: string,
): Promise<SubscriptionChangePreview> {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can preview subscription changes");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const targetPlan = await repo.getPlanById(targetPlanId);
  if (!targetPlan || !targetPlan.isActive)
    throw new NotFoundError("Plan not found");

  const currentSub = await prisma.subscription.findFirst({
    where: { parentId: parent.id },
    include: { plan: true },
  });

  // No current subscription — first-time purchase
  if (
    !currentSub ||
    currentSub.status !== SubscriptionStatus.ACTIVE ||
    new Date(currentSub.expiresAt) < new Date()
  ) {
    const newExpiresAt = new Date();
    newExpiresAt.setMonth(newExpiresAt.getMonth() + 1);
    const currentFeatures = currentSub
      ? computePlanFeatureLabels(currentSub.plan)
      : new Set<string>();
    const targetFeatures = computePlanFeatureLabels(targetPlan);
    return {
      isUpgrade: true,
      isDowngrade: false,
      currentPlanName: currentSub?.plan.name ?? "Aucun",
      targetPlanName: targetPlan.name,
      currentPlanPrice: currentSub?.plan.price ?? 0,
      targetPlanPrice: targetPlan.price,
      daysRemaining: 0,
      totalDays: 30,
      creditCents: 0,
      amountDueCents: Math.round(targetPlan.price * 100),
      newExpiresAt: newExpiresAt.toISOString(),
      gainedFeatures: [...targetFeatures].filter(
        (f) => !currentFeatures.has(f),
      ),
      lostFeatures: [],
    };
  }

  const now = new Date();
  const expiresAt = new Date(currentSub.expiresAt);
  const startedAt = new Date(currentSub.startedAt);
  const totalMs = expiresAt.getTime() - startedAt.getTime();
  const totalDays = Math.round(totalMs / 86_400_000) || 30;
  const remainingMs = Math.max(0, expiresAt.getTime() - now.getTime());
  const daysRemaining = Math.ceil(remainingMs / 86_400_000);

  const currentPlanPriceCents = Math.round(currentSub.plan.price * 100);
  const targetPlanPriceCents = Math.round(targetPlan.price * 100);

  // Credit = unused portion of current plan (price in cents)
  const creditCents = Math.round(
    (daysRemaining / totalDays) * currentPlanPriceCents,
  );

  const isUpgrade = targetPlan.price > currentSub.plan.price;
  const isDowngrade = targetPlan.price < currentSub.plan.price;

  let amountDueCents: number;
  let newExpiresAt: Date;

  if (isUpgrade) {
    amountDueCents = Math.max(0, targetPlanPriceCents - creditCents);
    newExpiresAt = new Date();
    newExpiresAt.setMonth(newExpiresAt.getMonth() + 1);
  } else if (isDowngrade) {
    amountDueCents = 0;
    // Credit buys extra days on the lower plan
    const extraDays = Math.round((creditCents / targetPlanPriceCents) * 30);
    newExpiresAt = new Date(expiresAt);
    newExpiresAt.setDate(newExpiresAt.getDate() + extraDays);
  } else {
    // Same price — renew normally
    amountDueCents = targetPlanPriceCents;
    newExpiresAt = new Date();
    newExpiresAt.setMonth(newExpiresAt.getMonth() + 1);
  }

  const currentFeatures = computePlanFeatureLabels(currentSub.plan);
  const targetFeatures = computePlanFeatureLabels(targetPlan);

  return {
    isUpgrade,
    isDowngrade,
    currentPlanName: currentSub.plan.name,
    targetPlanName: targetPlan.name,
    currentPlanPrice: currentSub.plan.price,
    targetPlanPrice: targetPlan.price,
    daysRemaining,
    totalDays,
    creditCents,
    amountDueCents,
    newExpiresAt: newExpiresAt.toISOString(),
    gainedFeatures: [...targetFeatures].filter((f) => !currentFeatures.has(f)),
    lostFeatures: [...currentFeatures].filter((f) => !targetFeatures.has(f)),
  };
}

export async function createSubscriptionIntent(
  user: AuthPayload,
  data: CreateSubscriptionIntentInput,
) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can subscribe");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const plan = await repo.getPlanById(data.planId);
  if (!plan || !plan.isActive) throw new NotFoundError("Plan not found");

  const preview = await getSubscriptionChangePreview(user, data.planId);

  // Downgrade: no payment needed — just switch plan and extend expiry
  if (preview.isDowngrade && preview.amountDueCents === 0) {
    const newExpiresAt = new Date(preview.newExpiresAt);
    await prisma.subscription.update({
      where: { parentId: parent.id },
      data: {
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
        expiresAt: newExpiresAt,
      },
    });
    // Record it as a zero-amount order for audit trail
    await prisma.order.create({
      data: {
        parentId: parent.id,
        type: OrderType.SUBSCRIPTION,
        status: OrderStatus.PAID,
        amount: 0,
        metadata: {
          planId: plan.id,
          changeType: "downgrade",
          creditCents: preview.creditCents,
        },
        items: {
          create: {
            description: `Downgrade to ${plan.name} (credit applied)`,
            unitAmount: 0,
            quantity: 1,
          },
        },
      },
    });
    return {
      clientSecret: null,
      orderId: null,
      amount: 0,
      immediate: true,
    };
  }

  const amountCents = preview.amountDueCents;
  const customerId = await getOrCreateStripeCustomer(parent);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: "cad",
    customer: customerId,
    automatic_payment_methods: { enabled: true },
    metadata: { orderId: "", orderType: OrderType.SUBSCRIPTION },
  });

  const order = await repo.createSubscriptionOrder({
    parentId: parent.id,
    planId: plan.id,
    amount: amountCents,
    stripePaymentIntentId: paymentIntent.id,
    description: `${preview.isUpgrade ? "Upgrade" : "Switch"} to ${plan.name}`,
    newExpiresAt: preview.newExpiresAt,
  });

  await stripe.paymentIntents.update(paymentIntent.id, {
    metadata: { orderId: order.id, orderType: OrderType.SUBSCRIPTION },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    orderId: order.id,
    amount: amountCents,
    immediate: false,
  };
}

export async function getOrder(user: AuthPayload, orderId: string) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can view orders");
  }
  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const order = await repo.findOrderById(orderId, parent.id);
  if (!order) throw new NotFoundError("Order not found");

  // Self-healing: if order is PAID but linked session is still PENDING_PAYMENT,
  // the webhook succeeded on the order but may have missed the session update.
  if (order.status === OrderStatus.PAID && order.type === OrderType.SESSION) {
    const stuck = await prisma.session.count({
      where: { orderId, status: "PENDING_PAYMENT" },
    });
    if (stuck > 0) {
      console.log(
        `[getOrder] Self-healing: order ${orderId} is PAID but ${stuck} session(s) still PENDING_PAYMENT — fixing`,
      );
      await prisma.session.updateMany({
        where: { orderId, status: "PENDING_PAYMENT" },
        data: { status: "SCHEDULED" },
      });
    }
  }

  return order;
}

export async function listOrders(user: AuthPayload, queryParentId?: string) {
  if (user.role === UserRole.ADMIN && queryParentId) {
    return repo.listOrdersByParentId(queryParentId);
  }
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Access denied");
  }
  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");
  return repo.listOrdersByParent(parent.id);
}

export async function issueRefund(user: AuthPayload, orderId: string) {
  if (user.role !== UserRole.ADMIN) {
    throw new ForbiddenError("Only admins can issue refunds");
  }
  const order = await repo.findOrderById(orderId);
  if (!order) throw new NotFoundError("Order not found");
  if (!order.stripePaymentIntentId) {
    throw new ValidationError("Order has no associated payment intent");
  }

  await stripe.refunds.create({
    payment_intent: order.stripePaymentIntentId,
  });

  await repo.handleRefund(orderId);
  return { success: true };
}

async function notifyParentFromOrder(
  orderId: string,
  type: string,
  extra?: Record<string, unknown>,
) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { parent: { include: { user: true } } },
    });
    if (order?.parent?.user) {
      void notificationService.createNotification(order.parent.user.id, type, {
        orderId,
        amount: order.amount,
        currency: order.currency,
        ...extra,
      });
    }
  } catch (err) {
    console.error("[payments] Failed to send payment notification:", err);
  }
}

export async function cancelSessionIntent(
  user: AuthPayload,
  sessionId: string,
) {
  if (user.role !== UserRole.PARENT) {
    throw new ForbiddenError("Only parents can cancel payment intents");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
  });
  if (!session) throw new NotFoundError("Session not found");
  if (session.parentId !== parent.id) {
    throw new ForbiddenError("Session does not belong to this parent");
  }
  if (session.status !== "PENDING_PAYMENT") {
    throw new ValidationError("Session is not pending payment");
  }

  console.log(
    `[cancelSessionIntent] Reverting session ${sessionId}, orderId=${session.orderId}`,
  );

  // Check actual Stripe PaymentIntent status before reverting — the payment
  // may have succeeded on Stripe's side even though the client reported an error.
  if (session.orderId) {
    const order = await prisma.order.findUnique({
      where: { id: session.orderId },
    });
    if (order?.stripePaymentIntentId) {
      try {
        const pi = await stripe.paymentIntents.retrieve(
          order.stripePaymentIntentId,
        );
        if (pi.status === "succeeded") {
          console.log(
            `[cancelSessionIntent] Stripe PI already succeeded — skipping cancel, letting webhook handle it`,
          );
          return;
        }
      } catch {
        // If we can't reach Stripe, fall through to the DB-level check below
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    if (session.orderId) {
      const order = await tx.order.findUnique({
        where: { id: session.orderId },
      });
      // If the order is already PAID (webhook beat us), don't revert — the
      // session will be moved to SCHEDULED by handlePaymentSuccess.
      if (order && order.status === OrderStatus.PAID) {
        return;
      }
      if (order && order.status === OrderStatus.PENDING) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.CANCELLED },
        });
        if (order.stripePaymentIntentId) {
          try {
            await stripe.paymentIntents.cancel(order.stripePaymentIntentId);
          } catch {
            // PaymentIntent may already be cancelled or in a terminal state
          }
        }
      }
    }
    await tx.session.update({
      where: { id: sessionId },
      data: { status: "ACCEPTED", orderId: null },
    });
  });

  return { success: true };
}

export async function handleStripeWebhook(
  rawBody: Buffer,
  signature: string,
): Promise<void> {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    throw new ValidationError("Invalid Stripe webhook signature");
  }

  // Idempotency check
  const existing = await repo.findStripeEventLog(event.id);
  if (existing?.processed) return;

  if (!existing) {
    await repo.createStripeEventLog(event.id, event.type);
  }

  console.log(`[webhook] Processing event: ${event.type} (${event.id})`);

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as {
      id: string;
      metadata: Record<string, string>;
    };
    const orderId = pi.metadata?.orderId;
    const orderType = pi.metadata?.orderType;
    console.log(
      `[webhook] payment_intent.succeeded — orderId=${orderId}, orderType=${orderType}`,
    );
    if (orderId && orderType) {
      await repo.handlePaymentSuccess(orderId, orderType);
      console.log(
        `[webhook] handlePaymentSuccess completed for order ${orderId}`,
      );
      void notifyParentFromOrder(orderId, NotificationType.PAYMENT_RECEIVED);

      // Notify tutor that session payment succeeded
      if (orderType === OrderType.SESSION) {
        const session = await prisma.session.findFirst({
          where: { orderId },
          include: { tutor: { include: { user: true } } },
        });
        if (session) {
          void notificationService.createNotification(
            session.tutor.user.id,
            NotificationType.SESSION_SCHEDULED,
            { sessionId: session.id },
          );
        }
      }
    }
  } else if (event.type === "payment_intent.payment_failed") {
    const pi = event.data.object as { metadata: Record<string, string> };
    const orderId = pi.metadata?.orderId;
    if (orderId) {
      await repo.handlePaymentFailed(orderId);
      void notifyParentFromOrder(orderId, NotificationType.PAYMENT_FAILED);
    }
  } else if (event.type === "payment_intent.canceled") {
    const pi = event.data.object as { metadata: Record<string, string> };
    const orderId = pi.metadata?.orderId;
    if (orderId) {
      await repo.handlePaymentFailed(orderId);
      void notifyParentFromOrder(orderId, NotificationType.PAYMENT_FAILED);
    }
  } else if (event.type === "charge.refunded") {
    const charge = event.data.object as { payment_intent: string };
    if (charge.payment_intent) {
      const order = await repo.findOrderByPaymentIntentId(
        charge.payment_intent as string,
      );
      if (order) {
        await repo.handleRefund(order.id);
        void notifyParentFromOrder(order.id, NotificationType.ORDER_REFUNDED);
      }
    }
  }

  // Only mark processed after successful handling — on error,
  // the event stays unprocessed for retry on next webhook delivery
  await repo.markStripeEventProcessed(event.id);
}
