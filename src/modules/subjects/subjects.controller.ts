import { Request, Response } from "express";
import * as service from "./subjects.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";

export async function listSubjects(
  _req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listSubjects());
}

export async function getSubject(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getSubject(req.params.id));
}

export async function createSubject(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(res, await service.createSubject(req.body));
}

export async function updateSubject(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.updateSubject(req.params.id, req.body));
}

export async function deleteSubject(
  req: Request,
  res: Response,
): Promise<void> {
  await service.deleteSubject(req.params.id);
  sendNoContent(res);
}
