import { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../shared/errors/AppError";
import { UserRole } from "../shared/constants/enums";

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    if (!roles.includes(req.user.role)) {
      throw new ForbiddenError(
        `Requires one of: ${roles.join(", ")}. Got: ${req.user.role}`,
      );
    }
    next();
  };
}
