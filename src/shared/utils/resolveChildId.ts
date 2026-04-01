import { UserRole } from "../constants/enums";
import { prisma } from "../db/prisma";

export async function resolveChildId(
  userId: string,
  role: string,
  queriedChildId?: string,
): Promise<string | undefined> {
  if (queriedChildId) return queriedChildId;
  if (role === UserRole.CHILD) {
    const child = await prisma.child.findFirst({ where: { userId } });
    return child?.id;
  }
  return undefined;
}
