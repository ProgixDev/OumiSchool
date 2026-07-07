import { Request, Response } from "express";
import * as service from "./messaging.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";

export async function listConversations(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listConversations(req.user!.userId));
}
export async function listContacts(req: Request, res: Response): Promise<void> {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  sendSuccess(res, await service.listContacts(req.user!.userId, q));
}
export async function createConversation(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(
    res,
    await service.createConversation(req.user!.userId, req.body),
  );
}
export async function getConversation(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.getConversation(req.user!.userId, req.params.id),
  );
}
export async function listMessages(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listMessages(req.user!.userId, req.params.id));
}
export async function sendMessage(req: Request, res: Response): Promise<void> {
  sendCreated(res, await service.sendMessage(req.user!.userId, req.body));
}
export async function markRead(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.markMessageRead(req.user!.userId, req.params.id),
  );
}
export async function getUnreadCount(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getUnreadCount(req.user!.userId));
}
export async function markConversationRead(
  req: Request,
  res: Response,
): Promise<void> {
  await service.markConversationRead(req.user!.userId, req.params.id);
  sendSuccess(res, { ok: true });
}
