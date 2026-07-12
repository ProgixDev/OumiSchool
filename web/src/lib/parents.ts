import type { AdminParent } from "@/hooks/parents/api";
import type { Plan } from "@/hooks/settings";
import type { Parent, ParentStatus } from "@/types";

const PLAN_COLORS = [
  "oklch(0.58 0.16 155)",
  "oklch(0.62 0.16 80)",
  "oklch(0.52 0.14 250)",
  "oklch(0.68 0.18 20)",
];

export interface PlanMeta {
  id: string;
  name: string;
  color: string;
  price: number;
  description: string;
  maxChildren: number | null;
  resourceAccess: boolean;
  prioritySupport: boolean;
}

export function adaptPlanMeta(plan: Plan, index: number): PlanMeta {
  return {
    id: plan.id,
    name: plan.name,
    color: PLAN_COLORS[index % PLAN_COLORS.length],
    price: plan.price,
    description: plan.description ?? "",
    maxChildren: plan.maxChildren,
    resourceAccess: plan.includesFreeResources || plan.includesPaidResources,
    prioritySupport: plan.hasPrioritySupport,
  };
}

export function getPlanMeta(
  planId: string | null | undefined,
  plans: Plan[],
): PlanMeta | undefined {
  if (!planId) return undefined;
  const index = plans.findIndex((p) => p.id === planId);
  if (index === -1) return undefined;
  return adaptPlanMeta(plans[index], index);
}

export function getPlanFilterOptions(plans: Plan[]) {
  return plans.map((p) => ({ label: p.name, value: p.id }));
}

export function calculateAge(dateOfBirth: string | null): number {
  if (!dateOfBirth) return 0;
  const today = new Date();
  const birth = new Date(dateOfBirth);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function adaptParent(parent: AdminParent): Parent {
  const normalizedStatus = String(parent.user?.status ?? "").toUpperCase();
  const status: ParentStatus =
    normalizedStatus === "ACTIVE"
      ? "active"
      : normalizedStatus === "SUSPENDED"
        ? "suspended"
        : "inactive";

  return {
    id: parent.id,
    name: `${parent.firstName} ${parent.lastName}`.trim(),
    email: parent.user.email,
    phone: parent.phone ?? "—",
    location: parent.location ?? "—",
    status,
    children: parent.children.map((child) => ({
      name: child.name,
      grade: child.grade,
      age: calculateAge(child.dateOfBirth),
      studentId: child.id,
    })),
    paymentStatus: parent.paymentStatus,
    joinedDate: new Date(parent.user.createdAt).toLocaleDateString("fr-FR", {
      month: "short",
      year: "numeric",
    }),
    planId: parent.planId,
    notes: parent.notes ?? "",
    totalPayments: parent.totalPayments,
    monthlyFee: parent.monthlyFee ?? undefined,
  };
}

export function getParentInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
