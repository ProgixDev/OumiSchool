import { Request, Response } from "express";
import * as service from "./lessons.service";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../shared/utils/response";

// ─── Series ──────────────────────────────────────────────────────────────────

export async function listSeries(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.listSeries(req.query as Record<string, string>),
  );
}

export async function getSeries(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getSeriesById(req.params.id));
}

export async function createSeries(req: Request, res: Response): Promise<void> {
  sendCreated(res, await service.createSeries(req.user!.userId, req.body));
}

export async function updateSeries(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.updateSeries(
      req.user!.userId,
      req.user!.role,
      req.params.id,
      req.body,
    ),
  );
}

export async function deleteSeries(req: Request, res: Response): Promise<void> {
  await service.deleteSeries(req.user!.userId, req.user!.role, req.params.id);
  sendNoContent(res);
}

// ─── Lessons ─────────────────────────────────────────────────────────────────

export async function listLessons(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.listLessons(req.query as Record<string, string>),
  );
}

export async function getMyLessons(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getMyLessons(req.user!.userId));
}

export async function getLesson(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getLessonById(req.params.id));
}

export async function getLessonUsage(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getLessonUsage(req.params.id));
}

export async function createLesson(req: Request, res: Response): Promise<void> {
  sendCreated(
    res,
    await service.createLesson(req.user!.userId, req.user!.role, req.body),
  );
}

export async function updateLesson(req: Request, res: Response): Promise<void> {
  sendSuccess(
    res,
    await service.updateLesson(
      req.user!.userId,
      req.user!.role,
      req.params.id,
      req.body,
    ),
  );
}

export async function deleteLesson(req: Request, res: Response): Promise<void> {
  await service.deleteLesson(req.user!.userId, req.user!.role, req.params.id);
  sendNoContent(res);
}

// ─── Tutor grouped view ───────────────────────────────────────────────────────

export async function getTutorLessonsGrouped(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorLessonsGrouped(req.params.tutorId));
}
