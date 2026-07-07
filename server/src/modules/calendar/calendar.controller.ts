import { Request, Response } from "express";
import * as service from "./calendar.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";

export async function getEvents(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.getCalendarEvents(
      req.user!.userId,
      req.user!.role,
      req.query as Record<string, string>,
    ),
  );
}

export async function getEvent(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.getCalendarEvent(
      req.user!.userId,
      req.user!.role,
      req.params.id,
    ),
  );
}

export async function createEvent(req: Request, res: Response): Promise<void> {
  sendCreated(
    res,
    await service.createCalendarEvent(
      req.user!.userId,
      req.user!.role,
      req.body,
    ),
  );
}

export async function updateEvent(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.updateCalendarEvent(
      req.user!.userId,
      req.user!.role,
      req.params.id,
      req.body,
    ),
  );
}

export async function deleteEvent(req: Request, res: Response): Promise<void> {
  await service.deleteCalendarEvent(
    req.user!.userId,
    req.user!.role,
    req.params.id,
  );
  sendNoContent(res);
}
