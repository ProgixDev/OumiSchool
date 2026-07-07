import { Request, Response } from "express";
import * as service from "./users.service";
import { sendSuccess } from "../../shared/utils/response";

export async function getMe(req: Request, res: Response): Promise<void> {
  const user = await service.getCurrentUser(req.user!.userId);
  sendSuccess(res, user);
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  const user = await service.updateProfile(req.user!.userId, req.body);
  sendSuccess(res, user);
}

export async function changePassword(
  req: Request,
  res: Response,
): Promise<void> {
  await service.changePassword(
    req.user!.userId,
    req.body.currentPassword,
    req.body.newPassword,
  );
  sendSuccess(res, { message: "Password updated" });
}

export async function savePushToken(
  req: Request,
  res: Response,
): Promise<void> {
  // Accept { token: string } to register, or { token: null } to deregister
  const token = req.body.token ?? null;
  if (token !== null && typeof token !== "string") {
    res.status(400).json({ message: "token must be a string or null" });
    return;
  }
  await service.savePushToken(req.user!.userId, token);
  sendSuccess(res, { message: "Push token saved" });
}
