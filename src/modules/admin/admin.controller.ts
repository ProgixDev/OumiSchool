import { Request, Response } from "express";
import fs from "fs";
import path from "path";
import * as service from "./admin.service";
import { prisma } from "../../shared/db/prisma";
import { sendSuccess, sendCreated } from "../../shared/utils/response";
import { parsePagination, paginateArray } from "../../shared/utils/pagination";

export async function getOverview(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getOverviewMetrics());
}
export async function listTutors(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req.query);
  const all = await service.listAllTutors();
  sendSuccess(res, paginateArray(all, pagination));
}
export async function listPendingTutors(
  req: Request,
  res: Response,
): Promise<void> {
  const pagination = parsePagination(req.query);
  const all = await service.listPendingTutors();
  sendSuccess(res, paginateArray(all, pagination));
}
export async function getTutorDetail(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getTutorDetail(req.params.id));
}
export async function approveTutor(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.approveTutor(req.params.id));
}
export async function rejectTutor(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.rejectTutor(req.params.id));
}
export async function deactivateTutor(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.deactivateTutor(req.params.id));
}
export async function listParents(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req.query);
  const all = await service.listAllParents();
  sendSuccess(res, paginateArray(all, pagination));
}
export async function getParentDetail(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getParentDetail(req.params.id));
}
export async function activateParent(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.updateParentStatus(req.params.id, "ACTIVE"));
}
export async function suspendParent(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.updateParentStatus(req.params.id, "SUSPENDED"),
  );
}
export async function listStudents(req: Request, res: Response): Promise<void> {
  const pagination = parsePagination(req.query);
  const all = await service.listStudents();
  sendSuccess(res, paginateArray(all, pagination));
}
export async function getStudentDetail(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getStudentDetail(req.params.id));
}
export async function deactivateStudent(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.deactivateStudent(req.params.id));
}
export async function reactivateStudent(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.reactivateStudent(req.params.id));
}
export async function createAdminStudent(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(res, await service.createAdminStudent(req.body));
}
export async function createAdminTutor(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(res, await service.createAdminTutor(req.body));
}
export async function createAdminParent(
  req: Request,
  res: Response,
): Promise<void> {
  sendCreated(res, await service.createAdminParent(req.body));
}
export async function deactivateParent(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.updateParentStatus(req.params.id, "SUSPENDED"),
  );
}
export async function listResources(
  _req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.listAllResources());
}
export async function getResourceDetail(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getResourceDetail(req.params.id));
}
export async function updateResourceStatus(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    res,
    await service.updateResourceStatus(req.params.id, req.body.status),
  );
}
export async function archiveResource(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.archiveResource(req.params.id));
}

export async function getResourceActivity(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getResourceActivity(req.params.id));
}

export async function serveResourceFile(
  req: Request,
  res: Response,
): Promise<void> {
  const resource = await prisma.resource.findFirst({
    where: { id: req.params.id, deletedAt: null },
  });

  if (!resource || !resource.fileUrl) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Resource not found" },
    });
    return;
  }

  const isDownload = req.query.download === "1";
  const disposition = isDownload ? "attachment" : "inline";

  if (resource.fileUrl.startsWith("/uploads/")) {
    const filename = path.basename(resource.fileUrl);
    const filePath = path.resolve(process.cwd(), "uploads", filename);

    if (!fs.existsSync(filePath)) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "File not found on disk" },
      });
      return;
    }

    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${encodeURIComponent(filename)}"`,
    );
    res.sendFile(filePath);
    return;
  }

  // External URL — redirect the admin directly
  res.redirect(resource.fileUrl);
}
export async function getCommission(
  _req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.getCommission());
}
export async function updateCommission(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.updateCommission(req.body.commissionPct));
}

// ─── Plans ─────────────────────────────────────────────────────────────────

export async function listPlans(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPlans());
}

export async function getPlan(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.getPlan(req.params.id));
}

export async function createPlan(req: Request, res: Response): Promise<void> {
  sendCreated(res, await service.createPlan(req.body));
}

export async function updatePlan(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.updatePlan(req.params.id, req.body));
}

export async function deletePlan(req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.deletePlan(req.params.id));
}

export async function reactivatePlan(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.reactivatePlan(req.params.id));
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export async function listOrders(req: Request, res: Response): Promise<void> {
  const { parentId } = req.query;
  if (parentId) {
    sendSuccess(res, await service.listOrdersByParent(parentId as string));
  } else {
    sendSuccess(res, await service.listOrders());
  }
}

// ─── Payouts ─────────────────────────────────────────────────────────────────

export async function listPayouts(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, await service.listPayouts());
}

export async function createTutorPayout(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(res, await service.createTutorPayout(req.params.id, req.body));
}
