import { Router } from "express";
import * as controller from "./payments.controller";
import { requireRole } from "../../middleware/role.middleware";
import { UserRole } from "../../shared/constants/enums";

// Note: webhook route (raw body) is registered separately in app.ts BEFORE express.json()
const paymentsRouter = Router();

// All routes below already have `authenticate` applied at the app level

// Stripe customer + ephemeral key (mobile PaymentSheet init)
paymentsRouter.post(
  "/customer",
  requireRole(UserRole.PARENT),
  controller.getCustomer,
);

// Create PaymentIntent for a new session booking
paymentsRouter.post(
  "/sessions/create-intent",
  requireRole(UserRole.PARENT),
  controller.createSessionIntent,
);

// Cancel a pending session payment intent (reverts session to ACCEPTED)
paymentsRouter.post(
  "/sessions/:sessionId/cancel-intent",
  requireRole(UserRole.PARENT),
  controller.cancelSessionIntentHandler,
);

// Create PaymentIntent for a paid resource
paymentsRouter.post(
  "/resources/create-intent",
  requireRole(UserRole.PARENT),
  controller.createResourceIntent,
);

// Preview proration for a subscription plan change
paymentsRouter.get(
  "/subscriptions/change-preview",
  requireRole(UserRole.PARENT),
  controller.getSubscriptionChangePreview,
);

// Create PaymentIntent for a subscription plan
paymentsRouter.post(
  "/subscriptions/create-intent",
  requireRole(UserRole.PARENT),
  controller.createSubscriptionIntent,
);

// Poll order status
paymentsRouter.get("/orders/:id", controller.getOrder);

// List parent's orders (admin can pass ?parentId=)
paymentsRouter.get("/orders", controller.listOrders);

// Admin: issue a refund for an order
paymentsRouter.post(
  "/orders/:id/refund",
  requireRole(UserRole.ADMIN),
  controller.issueRefund,
);

export { paymentsRouter };

// Standalone webhook router (registered with express.raw() in app.ts)
export { default as webhookRouter } from "./webhook.router";
