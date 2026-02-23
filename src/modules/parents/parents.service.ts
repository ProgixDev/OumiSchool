import { NotFoundError, ForbiddenError, DomainError } from "../../shared/errors/AppError";
import { ParentProfile, CreateChildInput, UpdateChildInput, ChildRecord } from "./parents.types";
import * as repo from "./parents.repo";

async function requireParent(userId: string): Promise<ParentProfile> {
  const parent = await repo.findParentByUserId(userId);
  if (!parent) {
    throw new NotFoundError("Parent profile not found");
  }

  if (parent.user.status !== "ACTIVE") {
    throw new ForbiddenError("Inactive parent account");
  }

  return parent;
}

function ensureOwnership(child: ChildRecord, parentId: string): void {
  if (child.parentId !== parentId) {
    throw new ForbiddenError("You can only access your own children");
  }

  if (child.deletedAt) {
    throw new NotFoundError("Child not found");
  }
}

export async function getParentProfile(userId: string): Promise<ParentProfile> {
  return requireParent(userId);
}

export async function updateParentProfile(
  userId: string,
  data: Partial<Pick<ParentProfile, "firstName" | "lastName" | "phone" | "location">>
): Promise<ParentProfile> {
  await requireParent(userId);

  return repo.updateParentByUserId(userId, {
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    location: data.location,
  });
}

export async function listChildren(userId: string): Promise<ChildRecord[]> {
  const parent = await requireParent(userId);
  return repo.findChildrenByParentId(parent.id);
}

export async function createChild(userId: string, data: CreateChildInput): Promise<ChildRecord> {
  const parent = await requireParent(userId);

  return repo.createChild({
    parentId: parent.id,
    name: data.name,
    dateOfBirth: new Date(data.dateOfBirth),
    grade: data.grade,
  });
}

export async function getChildById(userId: string, childId: string): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);
  return child;
}

export async function updateChild(userId: string, childId: string, data: UpdateChildInput): Promise<ChildRecord> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);

  return repo.updateChildById(childId, {
    name: data.name,
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
    grade: data.grade,
  });
}

export async function deleteChild(userId: string, childId: string): Promise<void> {
  const parent = await requireParent(userId);
  const child = await repo.findChildById(childId);
  if (!child) {
    throw new NotFoundError("Child not found");
  }

  ensureOwnership(child, parent.id);

  const upcomingSessions = await repo.countUpcomingSessionsForChild(childId);
  if (upcomingSessions > 0) {
    throw new DomainError("Cannot delete child with upcoming sessions");
  }

  const unpaidInvoices = await repo.countUnpaidInvoicesForParent(parent.id);
  if (unpaidInvoices > 0) {
    throw new DomainError("Cannot delete child while unpaid invoices exist");
  }

  await repo.softDeleteChild(childId);
}
