import { AuthPayload } from "../../middleware/auth.middleware";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import {
  AccountStatus,
  NotificationType,
  OrderStatus,
  OrderType,
  SubscriptionStatus,
  TutorApprovalStatus,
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
import * as resourcesRepo from "../resources/resources.repo";
import {
  CreateResourceIntentInput,
  CreateSessionIntentInput,
  CreateSubscriptionIntentInput,
} from "./payments.types";
import { assertWithinAvailabilityForTimezone } from "../../shared/utils/timezone";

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
    throw new ForbiddenError("Only parents can request sessions");
  }

  const startTime = new Date(data.startTime);
  const endTime = new Date(data.endTime);
  if (startTime >= endTime) {
    throw new ValidationError("startTime must be before endTime");
  }

  const parent = await repo.getParentByUserId(user.userId);
  if (!parent) throw new NotFoundError("Parent profile not found");

  if ((parent as any).user?.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Parent account is inactive");
  }

  // Validate primary child belongs to parent
  const primaryChildId = data.childId ?? data.childrenIds?.[0];
  if (!primaryChildId) {
    throw new ValidationError("childId or childrenIds is required");
  }
  const primaryChild = await repo.getChildByIdAndParent(
    primaryChildId,
    parent.id,
  );
  if (!primaryChild) {
    throw new ForbiddenError("Child does not belong to parent");
  }

  const allChildIds = Array.from(
    new Set([primaryChildId, ...(data.childrenIds ?? [])]),
  );
  if (data.type === "group" && allChildIds.length < 2) {
    throw new ValidationError(
      "Group sessions require at least two children in childrenIds",
    );
  }

  const tutor = await repo.getTutorById(data.tutorId);
  if (!tutor) throw new NotFoundError("Tutor not found");
  if (
    tutor.approvalStatus !== TutorApprovalStatus.APPROVED ||
    (tutor as any).user?.status !== AccountStatus.ACTIVE
  ) {
    throw new ForbiddenError("Tutor is not available for booking");
  }

  const bookingTimeZone = data.timezone || (parent as any).timezone || "UTC";
  assertWithinAvailabilityForTimezone(
    (tutor as any).availability ?? [],
    startTime,
    endTime,
    bookingTimeZone,
  );

  // Check overlap
  const overlaps = await repo2.findOverlappingSessions(
    tutor.id,
    startTime,
    endTime,
  );
  if (overlaps.length > 0) {
    throw new ConflictError("Session overlaps an existing booking");
  }

  const hours = (endTime.getTime() - startTime.getTime()) / 3_600_000;
  const price = Number((hours * tutor.hourlyRate).toFixed(2));
  if (price <= 0)
    throw new ValidationError("Calculated session price must be positive");

  const amountCents = Math.round(price * 100);
  const customerId = await getOrCreateStripeCustomer(parent as any);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: "cad",
    customer: customerId,
    automatic_payment_methods: { enabled: true },
    metadata: {
      orderId: "", // filled after order creation
      orderType: OrderType.SESSION,
    },
  });

  const { order, session } = await repo.createOrderAndSession({
    parentId: parent.id,
    tutorId: tutor.id,
    childId: primaryChildId,
    childrenIds: allChildIds,
    startTime,
    endTime,
    subjectId: data.subjectId,
    seriesId: data.seriesId,
    lessonId: data.lessonId,
    mode: data.mode,
    type: data.type,
    recurring: data.recurring,
    price,
    stripePaymentIntentId: paymentIntent.id,
    description: `Session with tutor on ${startTime.toISOString()}`,
  });

  // Update metadata on PaymentIntent with the orderId
  await stripe.paymentIntents.update(paymentIntent.id, {
    metadata: { orderId: order.id, orderType: OrderType.SESSION },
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

  const customerId = await getOrCreateStripeCustomer(parent as any);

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
  const customerId = await getOrCreateStripeCustomer(parent as any);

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

  try {
    if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as {
        id: string;
        metadata: Record<string, string>;
      };
      const orderId = pi.metadata?.orderId;
      const orderType = pi.metadata?.orderType;
      if (orderId && orderType) {
        await repo.handlePaymentSuccess(orderId, orderType);
        void notifyParentFromOrder(orderId, NotificationType.PAYMENT_RECEIVED);
      }
    } else if (event.type === "payment_intent.payment_failed") {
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

    await repo.markStripeEventProcessed(event.id);
  } catch (err) {
    // Don't mark processed — will retry on next webhook delivery
    throw err;
  }
}
