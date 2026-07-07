import { Request, Response } from "express";
import * as service from "./auth.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";
import { RegisterInput, LoginInput } from "./auth.types";

export async function register(req: Request, res: Response): Promise<void> {
  const result = await service.registerUser(req.body as RegisterInput);
  sendCreated(res, result);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await service.loginUser(req.body as LoginInput);
  sendSuccess(res, result);
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const result = await service.refreshToken(req.body.refreshToken as string);
  sendSuccess(res, result);
}

export async function forgotPassword(
  req: Request,
  res: Response,
): Promise<void> {
  await service.requestPasswordReset(req.body.email as string);
  sendSuccess(res, { message: "Password reset code sent" });
}

export async function resetPassword(
  req: Request,
  res: Response,
): Promise<void> {
  await service.resetPassword(
    req.body.password as string,
    req.body.token as string | undefined,
    req.body.email as string | undefined,
    req.body.code as string | undefined,
  );
  sendSuccess(res, { message: "Password reset successfully" });
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  await service.verifyEmail(req.body.token as string);
  sendSuccess(res, { message: "Email verified" });
}

export async function sendOtp(req: Request, res: Response): Promise<void> {
  await service.sendOtp(req.body.email as string);
  sendSuccess(res, { message: "OTP sent" });
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
  await service.verifyOtp(req.body.email as string, req.body.code as string);
  sendSuccess(res, { message: "Email verified" });
}

export async function googleStart(req: Request, res: Response): Promise<void> {
  const redirectUri =
    typeof req.query.redirectUri === "string"
      ? req.query.redirectUri
      : undefined;
  const url = service.getGoogleOAuthStartUrl(redirectUri);
  res.redirect(url);
}

export async function googleCallback(
  req: Request,
  res: Response,
): Promise<void> {
  const code = typeof req.query.code === "string" ? req.query.code : undefined;
  const state =
    typeof req.query.state === "string" ? req.query.state : undefined;
  const providerError =
    typeof req.query.error === "string" ? req.query.error : undefined;

  if (providerError) {
    const failUrl = service.buildGoogleFailureRedirect(
      state,
      "Google sign-in was cancelled or failed",
    );
    res.redirect(failUrl);
    return;
  }

  if (!code || !state) {
    const failUrl = service.buildGoogleFailureRedirect(
      state,
      "Missing Google OAuth callback parameters",
    );
    res.redirect(failUrl);
    return;
  }

  try {
    const { redirectUri, auth } = await service.loginWithGoogleOAuthCode(
      code,
      state,
    );
    res.redirect(service.buildGoogleSuccessRedirect(redirectUri, auth));
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Google sign-in failed";
    const failUrl = service.buildGoogleFailureRedirect(state, message);
    res.redirect(failUrl);
  }
}
