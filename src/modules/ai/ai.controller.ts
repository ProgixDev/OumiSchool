import { Request, Response } from "express";
import * as service from "./ai.service";
import { sendSuccess } from "../../shared/utils/response";
import { NotFoundError } from "../../shared/errors/AppError";

export async function chatHandler(req: Request, res: Response): Promise<void> {
  const reply = await service.chat(req.body);
  sendSuccess(res, { reply });
}

export async function getConfig(req: Request, res: Response): Promise<void> {
  const validRoles = ["child", "parent", "tutor"];
  const role = req.params.role;
  if (!validRoles.includes(role))
    throw new NotFoundError(`No config for role: ${role}`);
  sendSuccess(res, service.getRoleConfig(role));
}
