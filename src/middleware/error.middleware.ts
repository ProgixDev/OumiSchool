import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../shared/errors/AppError";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Zod validation error
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: err.errors,
      },
    });
    return;
  }

  // Known operational error
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.constructor.name.toUpperCase().replace("ERROR", "_ERROR"),
        message: err.message,
      },
    });
    return;
  }

  // Multer validation/parsing errors
  if (err instanceof multer.MulterError) {
    res.status(400).json({
      success: false,
      error: {
        code: "UPLOAD_ERROR",
        message:
          err.code === "LIMIT_FILE_SIZE"
            ? "Uploaded file exceeds the allowed size limit"
            : err.message,
      },
    });
    return;
  }

  // Unknown error — do not leak internals in production
  console.error("[Unhandled Error]", err);
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message:
        process.env.NODE_ENV === "production"
          ? "An unexpected error occurred"
          : String(err),
    },
  });
}
