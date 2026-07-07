import { ConflictError, NotFoundError } from "../../shared/errors/AppError";
import * as repo from "./subjects.repo";
import { CreateSubjectInput, UpdateSubjectInput } from "./subjects.types";

export async function listSubjects() {
  return repo.findAll();
}

export async function getSubject(id: string) {
  const subject = await repo.findById(id);
  if (!subject) throw new NotFoundError("Subject not found");
  return subject;
}

export async function createSubject(data: CreateSubjectInput) {
  const existing = await repo.findByName(data.name);
  if (existing)
    throw new ConflictError(`Subject "${data.name}" already exists`);
  return repo.createSubject(data);
}

export async function updateSubject(id: string, data: UpdateSubjectInput) {
  const subject = await repo.findById(id);
  if (!subject) throw new NotFoundError("Subject not found");

  if (data.name && data.name !== subject.name) {
    const conflict = await repo.findByName(data.name);
    if (conflict)
      throw new ConflictError(`Subject "${data.name}" already exists`);
  }

  return repo.updateSubject(id, data);
}

export async function deleteSubject(id: string) {
  const subject = await repo.findById(id);
  if (!subject) throw new NotFoundError("Subject not found");
  await repo.deleteSubject(id);
}
