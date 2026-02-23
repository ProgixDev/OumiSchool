import { Request, Response } from "express";
import * as service from "./parents.service";
import { sendSuccess, sendCreated, sendNoContent } from "../../shared/utils/response";

export async function getProfile(req: Request, res: Response): Promise<void> {
  const data = await service.getParentProfile(req.user!.userId);
  sendSuccess(res, data);
}
export async function updateProfile(req: Request, res: Response): Promise<void> {
  const data = await service.updateParentProfile(req.user!.userId, req.body);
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
  const data = await service.updateChild(req.user!.userId, req.params.id, req.body);
  sendSuccess(res, data);
}
export async function deleteChild(req: Request, res: Response): Promise<void> {
  await service.deleteChild(req.user!.userId, req.params.id);
  sendNoContent(res);
}
