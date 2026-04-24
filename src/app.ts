import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { errorMiddleware } from "./middleware/error.middleware";
import { signAvatarsMiddleware } from "./middleware/sign-avatars.middleware";

import authRouter from "./modules/auth/auth.routes";
import usersRouter from "./modules/users/users.routes";
import parentsRouter from "./modules/parents/parents.routes";
import tutorsRouter from "./modules/tutors/tutors.routes";
import sessionsRouter from "./modules/sessions/sessions.routes";
import subscriptionsRouter from "./modules/subscriptions/subscriptions.routes";
import billingRouter from "./modules/billing/billing.routes";
import revenueRouter from "./modules/revenue/revenue.routes";
import {
  conversationsRouter,
  messagesRouter,
} from "./modules/messaging/messaging.routes";
import resourcesRouter from "./modules/resources/resources.routes";
import notificationsRouter from "./modules/notifications/notifications.routes";
import adminRouter from "./modules/admin/admin.routes";
import subjectsRouter from "./modules/subjects/subjects.routes";
import { seriesRouter, lessonsRouter } from "./modules/lessons/lessons.routes";
import performanceRouter from "./modules/performance/performance.routes";
import reviewsRouter from "./modules/reviews/reviews.routes";
import calendarRouter from "./modules/calendar/calendar.routes";
import paymentMethodsRouter from "./modules/payment-methods/payment-methods.routes";
import aiRouter from "./modules/ai/ai.routes";
import {
  paymentsRouter,
  webhookRouter,
} from "./modules/payments/payments.routes";
import {
  tutorPayoutRouter,
  adminPayoutRouter,
} from "./modules/payouts/payouts.routes";
import {
  stripeWebhookRouter,
  paypalWebhookRouter,
} from "./modules/payouts/webhooks";
import { authenticate } from "./middleware/auth.middleware";

const app = express();

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: "*",
    credentials: true,
  }),
);
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

// ─── Stripe Webhook (raw body — MUST be before express.json()) ─────────────
app.use(
  "/payments/webhook/stripe",
  express.raw({ type: "application/json" }),
  webhookRouter,
);
app.use(
  "/webhooks/stripe",
  express.raw({ type: "application/json" }),
  stripeWebhookRouter,
);
app.use(
  "/webhooks/paypal",
  express.raw({ type: "application/json" }),
  paypalWebhookRouter,
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Response transforms ─────────────────────────────────────────────────────
// Rewrites any `avatarUrl` field in JSON responses to a short-lived Supabase signed URL
app.use(signAvatarsMiddleware);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/parents", parentsRouter);
// Payout routes must mount BEFORE /tutors so they match first.
app.use("/tutors/me", tutorPayoutRouter);
app.use("/tutors", tutorsRouter);
app.use("/sessions", sessionsRouter);
app.use("/subscriptions", subscriptionsRouter);
app.use("/payments", billingRouter);
app.use("/payments", authenticate, paymentsRouter);
app.use("/revenue", revenueRouter);
app.use("/conversations", conversationsRouter);
app.use("/messages", messagesRouter);
app.use("/resources", resourcesRouter);
app.use("/notifications", notificationsRouter);
app.use("/admin", adminRouter);
app.use("/subjects", subjectsRouter);
app.use("/children/:childId", performanceRouter);
app.use(reviewsRouter);
app.use("/calendar/events", calendarRouter);
app.use("/payment-methods", paymentMethodsRouter);
app.use("/lesson-series", seriesRouter);
app.use("/lessons", lessonsRouter);
app.use("/ai", aiRouter);
app.use("/admin/payouts", adminPayoutRouter);

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "Route not found" },
  });
});

// ─── Centralized Error Handler ────────────────────────────────────────────────
app.use(errorMiddleware);

export default app;
