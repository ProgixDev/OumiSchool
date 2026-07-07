import { Request, Response } from "express";
import * as service from "./parents.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";
import { uploadAvatar as uploadAvatarObject } from "../../shared/storage/supabase-storage";

export async function getProfile(req: Request, res: Response): Promise<void> {
  const data = await service.getParentProfile(req.user!.userId);
  sendSuccess(res, data);
}
export async function updateProfile(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.updateParentProfile(req.user!.userId, req.body);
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
  const data = await service.updateParentAvatar(req.user!.userId, key);
  sendSuccess(res, data);
}
export async function requestDeletion(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.requestAccountDeletion(
    req.user!.userId,
    req.body.reason as string | undefined,
  );
  sendSuccess(res, data);
}
export async function listChildren(req: Request, res: Response): Promise<void> {
  const data = await service.listChildren(req.user!.userId);
  sendSuccess(res, data);
}
export async function createChild(req: Request, res: Response): Promise<void> {
  const data = await service.createChild(req.user!.userId, req.body);
  sendCreated(res, data);
}
export async function getChild(req: Request, res: Response): Promise<void> {
  const data = await service.getChildById(req.user!.userId, req.params.id);
  sendSuccess(res, data);
}
export async function updateChild(req: Request, res: Response): Promise<void> {
  const data = await service.updateChild(
    req.user!.userId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, data);
}
export async function setChildEnrolledSubjects(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.setChildEnrolledSubjects(
    req.user!.userId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, data);
}
export async function addChildEnrolledSubject(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.addChildEnrolledSubject(
    req.user!.userId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, data);
}
export async function removeChildEnrolledSubject(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.removeChildEnrolledSubject(
    req.user!.userId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, data);
}
export async function uploadChildAvatar(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.file) {
    sendSuccess(res, { message: "No avatar uploaded" });
    return;
  }
  const key = await uploadAvatarObject(
    req.user!.userId,
    req.file,
    req.params.id,
  );
  const data = await service.updateChildAvatar(
    req.user!.userId,
    req.params.id,
    key,
  );
  sendSuccess(res, data);
}
export async function deleteChild(req: Request, res: Response): Promise<void> {
  await service.deleteChild(req.user!.userId, req.params.id);
  sendNoContent(res);
}
export async function getChildProgress(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.getChildProgress(req.user!.userId, req.params.id);
  sendSuccess(res, data);
}

export async function listFavoriteTutors(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.listFavoriteTutors(req.user!.userId);
  sendSuccess(res, data);
}

export async function addFavoriteTutor(
  req: Request,
  res: Response,
): Promise<void> {
  await service.addFavoriteTutor(req.user!.userId, req.params.tutorId);
  sendSuccess(res, { message: "Tutor added to favorites" });
}

export async function removeFavoriteTutor(
  req: Request,
  res: Response,
): Promise<void> {
  await service.removeFavoriteTutor(req.user!.userId, req.params.tutorId);
  sendSuccess(res, { message: "Tutor removed from favorites" });
}
