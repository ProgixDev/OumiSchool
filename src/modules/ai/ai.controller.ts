import { Request, Response } from "express";
import * as service from "./ai.service";
import { sendSuccess, sendCreated } from "../../shared/utils/response";
import { NotFoundError, UnauthorizedError } from "../../shared/errors/AppError";

// ─── POST /ai/chat ──────────────────────────────────────────────────────────
export async function chatHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const result = await service.chat(req.user.userId, {
    ...req.body,
    role: req.user.role,
  });
  sendSuccess(res, result);
}

// ─── POST /ai/chat/stream ───────────────────────────────────────────────────
export async function chatStreamHandler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.user) throw new UnauthorizedError();

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // disable nginx buffering
  res.flushHeaders();

  const userId = req.user.userId;
  let closed = false;

  // Handle client disconnect
  req.on("close", () => {
    closed = true;
  });

  await service.chatStream(
    userId,
    { ...req.body, role: req.user.role },
    // onChunk — send delta text to client
    (chunk) => {
      if (closed) return;
      res.write(
        `data: ${JSON.stringify({ type: "chunk", content: chunk })}\n\n`,
      );
    },
    // onDone — send completion signal
    (result) => {
      if (closed) return;
      res.write(
        `data: ${JSON.stringify({
          type: "done",
          sessionId: result.sessionId,
          fullMessage: result.fullMessage,
        })}\n\n`,
      );
      res.end();
    },
    // onError
    (error) => {
      if (closed) return;
      res.write(
        `data: ${JSON.stringify({
          type: "error",
          message: error.message || "Une erreur est survenue",
        })}\n\n`,
      );
      res.end();
    },
  );
}

// ─── POST /ai/sessions ─────────────────────────────────────────────────────
export async function createSessionHandler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const session = await service.createSession(req.user.userId, {
    ...req.body,
    role: req.user.role,
  });
  sendCreated(res, session);
}

// ─── GET /ai/sessions ──────────────────────────────────────────────────────
export async function listSessionsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const result = await service.listSessions(
    req.user.userId,
    req.user.role,
    page,
    limit,
  );
  sendSuccess(res, result.sessions, 200, result.meta);
}

// ─── GET /ai/sessions/:sessionId ────────────────────────────────────────────
export async function getSessionHandler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const session = await service.getSession(
    req.params.sessionId,
    req.user.userId,
    req.user.role,
  );
  if (!session) throw new NotFoundError("Session not found");
  sendSuccess(res, session);
}

// ─── DELETE /ai/sessions/:sessionId ─────────────────────────────────────────
export async function deleteSessionHandler(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  await service.deleteSession(
    req.params.sessionId,
    req.user.userId,
    req.user.role,
  );
  sendSuccess(res, { deleted: true });
}

// ─── GET /ai/config/:role ───────────────────────────────────────────────────
export async function getConfig(req: Request, res: Response): Promise<void> {
  const validRoles = ["child", "parent", "tutor"];
  const role = req.params.role;
  if (!validRoles.includes(role))
    throw new NotFoundError(`No config for role: ${role}`);

  const config = service.getRoleConfig(role);
  // Don't expose system prompt to the client
  const { systemPrompt: _systemPrompt, ...safeConfig } = config;
  sendSuccess(res, safeConfig);
}
