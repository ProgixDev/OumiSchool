import bcrypt from "bcryptjs";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../shared/errors/AppError";
import { AccountStatus, UserRole } from "../../shared/constants/enums";
import * as repo from "./users.repo";
import { UserProfile } from "./users.types";

function sanitizeUser(user: UserProfile): Omit<UserProfile, "passwordHash"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function getCurrentUser(
  userId: string,
): Promise<Omit<UserProfile, "passwordHash">> {
  const user = await repo.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Inactive accounts cannot access profile");
  }

  return sanitizeUser(user);
}

export async function updateProfile(
  userId: string,
  data: Record<string, unknown>,
): Promise<Omit<UserProfile, "passwordHash">> {
  const user = await repo.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (
    data.email &&
    typeof data.email === "string" &&
    data.email !== user.email
  ) {
    const existing = await repo.findByEmail(data.email);
    if (existing) {
      throw new ConflictError("Email is already in use");
    }
  }

  await repo.updateById(userId, {
    email: typeof data.email === "string" ? data.email : undefined,
  });

  if (user.role === UserRole.PARENT) {
    await repo.updateParentProfileByUserId(userId, {
      firstName:
        typeof data.firstName === "string" ? data.firstName : undefined,
      lastName: typeof data.lastName === "string" ? data.lastName : undefined,
      phone: typeof data.phone === "string" ? data.phone : undefined,
      location: typeof data.location === "string" ? data.location : undefined,
    });
  }

  const updated = await repo.findById(userId);
  if (!updated) {
    throw new NotFoundError("Updated user not found");
  }

  return sanitizeUser(updated);
}

export async function savePushToken(
  userId: string,
  token: string | null,
): Promise<void> {
  await repo.savePushToken(userId, token);
}

export async function changePassword(
  userId: string,
  current: string,
  next: string,
): Promise<void> {
  const user = await repo.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Inactive accounts cannot change password");
  }

  const matches = await bcrypt.compare(current, user.passwordHash);
  if (!matches) {
    throw new UnauthorizedError("Current password is incorrect");
  }

  const nextHash = await bcrypt.hash(
    next,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );
  await repo.updateById(userId, { passwordHash: nextHash });
}
