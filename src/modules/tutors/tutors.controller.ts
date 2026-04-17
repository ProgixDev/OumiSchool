import { Request, Response } from "express";
import * as service from "./tutors.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";
import { uploadAvatar as uploadAvatarObject } from "../../shared/storage/supabase-storage";

export async function listTutors(req: Request, res: Response): Promise<void> {
  const data = await service.listPublicTutors(
    req.query as Record<string, string>,
  );
  sendSuccess(res, data);
}
export async function getTutorAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorAvailability(req.params.id));
}
export async function getTutorAvailabilityWeekly(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getTutorAvailabilityWeekly(
      req.params.id,
      req.query as Record<string, string>,
    ),
  );
}
export async function getTutorAvailabilityMonthly(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getTutorAvailabilityMonthly(
      req.params.id,
      req.query as Record<string, string>,
    ),
  );
}
export async function listMyStudents(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listTutorStudents(req.user!.userId));
}
export async function getTutor(req: Request, res: Response): Promise<void> {
  const data = await service.getTutorProfile(req.params.id);
  sendSuccess(res, data);
}
export async function updateMe(req: Request, res: Response): Promise<void> {
  const data = await service.updateTutorProfile(req.user!.userId, req.body);
  sendSuccess(res, data);
}
export async function uploadAvatar(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    sendSuccess(res, { message: "No avatar uploaded" });
    return;
  }
  const key = await uploadAvatarObject(
    req.user!.userId,
    req.file,
    req.user!.userId,
  );
  const data = await service.updateTutorAvatar(req.user!.userId, key);
  sendSuccess(res, data);
}
export async function addAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.addAvailabilitySlot(req.user!.userId, req.body);
  sendCreated(res, data);
}
export async function updateAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.updateAvailabilitySlot(
    req.user!.userId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, data);
}
export async function removeAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  await service.removeAvailabilitySlot(req.user!.userId, req.params.id);
  sendNoContent(res);
}
export async function getMyAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getMyAvailability(req.user!.userId));
}
export async function toggleAvailability(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.toggleAvailabilitySlot(req.user!.userId, req.params.id),
  );
}
export async function getMyAvailabilityWeekly(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getMyAvailabilityWeekly(
      req.user!.userId,
      req.query as Record<string, string>,
    ),
  );
}
export async function getMyAvailabilityMonthly(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getMyAvailabilityMonthly(
      req.user!.userId,
      req.query as Record<string, string>,
    ),
  );
}
export async function listMySessions(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.listTutorSessions(req.user!.userId);
  sendSuccess(res, data);
}
export async function getMe(req: Request, res: Response): Promise<void> {
  const data = await service.getMe(req.user!.userId);
  sendSuccess(res, data);
}
export async function listMyResources(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.listMyResources(req.user!.userId);
  sendSuccess(res, data);
}
export async function getTutorBookedSlots(
  req: Request,
  res: Response,
): Promise<void> {
  const { from, to } = req.query as { from: string; to: string };
  sendSuccess(res, await service.getTutorBookedSlots(req.params.id, from, to));
}
export async function getEarnings(req: Request, res: Response): Promise<void> {
  const data = await service.getTutorEarnings(req.user!.userId);
  sendSuccess(res, data);
}
