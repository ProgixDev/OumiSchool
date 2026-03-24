import { Request, Response } from "express";
import * as service from "./sessions.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function listSessions(req: Request, res: Response): Promise<void> {
  const data = await service.listSessions(req.user!);
  sendSuccess(res, data);
}
export async function getSession(req: Request, res: Response): Promise<void> {
  const data = await service.getSessionById(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function requestSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.requestSession(req.user!, req.body);
  sendCreated(res, data);
}
export async function acceptSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.acceptSession(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function scheduleSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.scheduleSession(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function rejectSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.rejectSession(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function cancelSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.cancelSession(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function completeSession(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.completeSession(req.user!, req.params.id);
  sendSuccess(res, data);
}
export async function addMeetingLink(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await service.addMeetingLink(
    req.user!,
    req.params.id,
    req.body.meetingLink,
  );
  sendSuccess(res, data);
}
