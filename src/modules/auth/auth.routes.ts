import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { validate } from "../../middleware/validation.middleware";
import * as controller from "./auth.controller";
import {
  LoginSchema,
  RegisterSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  RefreshTokenSchema,
  SendOtpSchema,
  VerifyOtpSchema,
} from "./auth.types";

// ─── Rate limiters ────────────────────────────────────────────────────────────

// Strict limit for credential endpoints: 10 attempts per 15 minutes per IP
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many attempts, please try again later",
    },
  },
});

// Looser limit for OTP/password-reset sends: 5 per hour per IP
const sendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many requests, please try again later",
    },
  },
});

// ─── Routes ───────────────────────────────────────────────────────────────────

const router = Router();

router.post(
  "/register",
  credentialLimiter,
  validate(RegisterSchema),
  asyncHandler(controller.register),
);
router.post(
  "/login",
  credentialLimiter,
  validate(LoginSchema),
  asyncHandler(controller.login),
);
router.post(
  "/refresh",
  credentialLimiter,
  validate(RefreshTokenSchema),
  asyncHandler(controller.refresh),
);
router.post(
  "/forgot-password",
  sendLimiter,
  validate(ForgotPasswordSchema),
  asyncHandler(controller.forgotPassword),
);
router.post(
  "/reset-password",
  credentialLimiter,
  validate(ResetPasswordSchema),
  asyncHandler(controller.resetPassword),
);
router.post(
  "/verify-email",
  credentialLimiter,
  asyncHandler(controller.verifyEmail),
);
// OTP flow for mobile app
router.post(
  "/send-otp",
  sendLimiter,
  validate(SendOtpSchema),
  asyncHandler(controller.sendOtp),
);
router.post(
  "/verify-otp",
  credentialLimiter,
  validate(VerifyOtpSchema),
  asyncHandler(controller.verifyOtp),
);
router.get("/google/start", asyncHandler(controller.googleStart));
router.get("/google/callback", asyncHandler(controller.googleCallback));

export default router;
