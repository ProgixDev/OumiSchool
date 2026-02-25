import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  AccountStatus,
  SessionStatus,
  TutorApprovalStatus,
  UserRole,
} from "../src/shared/constants/enums";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS ?? 12);

const CREDENTIALS = {
  superAdmin: { email: "superadmin@email.com", password: "password123" },
  tutor: { email: "tutor@email.com", password: "password123" },
  parent: { email: "parent@email.com", password: "password123" },
  student: { email: "student@email.com", password: "password123" },
};

async function hash(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function seedSubjects() {
  const subjects = [
    { name: "Mathématiques", color: "#3B82F6", icon: "math" },
    { name: "Français", color: "#EF4444", icon: "french" },
    { name: "Sciences", color: "#10B981", icon: "science" },
    { name: "Anglais", color: "#6366F1", icon: "english" },
  ];

  await Promise.all(
    subjects.map((subject) =>
      prisma.subject.upsert({
        where: { name: subject.name },
        update: { color: subject.color, icon: subject.icon },
        create: subject,
      }),
    ),
  );
}

async function seedPlans() {
  const plans = [
    {
      id: "starter",
      name: "Starter",
      price: 29,
      description: "Plan d'entrée idéal pour un seul enfant.",
      features: ["1 enfant"],
      maxChildren: 1,
      includesFreeResources: true,
      includesPaidResources: false,
      maxResourceDownloads: 5,
      hasPrioritySupport: false,
      hasAdvancedAnalytics: false,
    },
    {
      id: "family",
      name: "Family",
      price: 59,
      description: "Parfait pour les familles avec plusieurs enfants.",
      features: ["Jusqu'à 3 enfants"],
      maxChildren: 3,
      includesFreeResources: true,
      includesPaidResources: false,
      maxResourceDownloads: 15,
      hasPrioritySupport: true,
      hasAdvancedAnalytics: false,
    },
    {
      id: "premium",
      name: "Premium",
      price: 89,
      description: "L'offre complète pour les familles nombreuses.",
      features: ["Enfants illimités"],
      maxChildren: null,
      includesFreeResources: true,
      includesPaidResources: true,
      maxResourceDownloads: 0,
      hasPrioritySupport: true,
      hasAdvancedAnalytics: true,
    },
  ];

  await Promise.all(
    plans.map((plan) =>
      prisma.plan.upsert({
        where: { name: plan.name },
        update: {
          price: plan.price,
          description: plan.description,
          features: plan.features,
          maxChildren: plan.maxChildren,
          includesFreeResources: plan.includesFreeResources,
          includesPaidResources: plan.includesPaidResources,
          maxResourceDownloads: plan.maxResourceDownloads,
          hasPrioritySupport: plan.hasPrioritySupport,
          hasAdvancedAnalytics: plan.hasAdvancedAnalytics,
          isActive: true,
        },
        create: {
          id: plan.id,
          name: plan.name,
          price: plan.price,
          description: plan.description,
          features: plan.features,
          maxChildren: plan.maxChildren,
          includesFreeResources: plan.includesFreeResources,
          includesPaidResources: plan.includesPaidResources,
          maxResourceDownloads: plan.maxResourceDownloads,
          hasPrioritySupport: plan.hasPrioritySupport,
          hasAdvancedAnalytics: plan.hasAdvancedAnalytics,
          isActive: true,
        },
      }),
    ),
  );
}

async function seedUsers() {
  const superAdmin = await prisma.user.upsert({
    where: { email: CREDENTIALS.superAdmin.email },
    update: {
      passwordHash: await hash(CREDENTIALS.superAdmin.password),
      role: UserRole.ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
    create: {
      email: CREDENTIALS.superAdmin.email,
      passwordHash: await hash(CREDENTIALS.superAdmin.password),
      role: UserRole.ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });

  const tutorUser = await prisma.user.upsert({
    where: { email: CREDENTIALS.tutor.email },
    update: {
      passwordHash: await hash(CREDENTIALS.tutor.password),
      role: UserRole.TUTOR,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
    create: {
      email: CREDENTIALS.tutor.email,
      passwordHash: await hash(CREDENTIALS.tutor.password),
      role: UserRole.TUTOR,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });

  const parentUser = await prisma.user.upsert({
    where: { email: CREDENTIALS.parent.email },
    update: {
      passwordHash: await hash(CREDENTIALS.parent.password),
      role: UserRole.PARENT,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
    create: {
      email: CREDENTIALS.parent.email,
      passwordHash: await hash(CREDENTIALS.parent.password),
      role: UserRole.PARENT,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });

  const studentUser = await prisma.user.upsert({
    where: { email: CREDENTIALS.student.email },
    update: {
      passwordHash: await hash(CREDENTIALS.student.password),
      role: UserRole.CHILD,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
    create: {
      email: CREDENTIALS.student.email,
      passwordHash: await hash(CREDENTIALS.student.password),
      role: UserRole.CHILD,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });

  const tutor = await prisma.tutor.upsert({
    where: { userId: tutorUser.id },
    update: {
      approvalStatus: TutorApprovalStatus.APPROVED,
      bio: "Tuteur seed pour l'environnement local.",
      hourlyRate: 25,
      subjects: ["Mathématiques", "Sciences"],
      languages: ["Français", "Anglais"],
      qualifications: ["Licence en Mathématiques"],
      location: "Casablanca",
      experience: "5 ans",
      sessionPricing: {
        individual: { online: 25, presential: 30 },
      },
    },
    create: {
      userId: tutorUser.id,
      approvalStatus: TutorApprovalStatus.APPROVED,
      bio: "Tuteur seed pour l'environnement local.",
      hourlyRate: 25,
      subjects: ["Mathématiques", "Sciences"],
      languages: ["Français", "Anglais"],
      qualifications: ["Licence en Mathématiques"],
      location: "Casablanca",
      experience: "5 ans",
      sessionPricing: {
        individual: { online: 25, presential: 30 },
      },
    },
  });

  const parent = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: {
      firstName: "Seed",
      lastName: "Parent",
      phone: "+212600000000",
      location: "Rabat",
      notes: "Parent de test seed.",
    },
    create: {
      userId: parentUser.id,
      firstName: "Seed",
      lastName: "Parent",
      phone: "+212600000000",
      location: "Rabat",
      notes: "Parent de test seed.",
    },
  });

  const child = await prisma.child.upsert({
    where: { userId: studentUser.id },
    update: {
      parentId: parent.id,
      name: "Seed Student",
      dateOfBirth: new Date("2014-05-20T00:00:00.000Z"),
      grade: "CE2",
      enrolledSubjects: ["Mathématiques", "Français", "Sciences"],
      avgScore: 84,
      attendanceRate: 96,
      deletedAt: null,
    },
    create: {
      userId: studentUser.id,
      parentId: parent.id,
      name: "Seed Student",
      dateOfBirth: new Date("2014-05-20T00:00:00.000Z"),
      grade: "CE2",
      enrolledSubjects: ["Mathématiques", "Français", "Sciences"],
      avgScore: 84,
      attendanceRate: 96,
    },
  });

  const starterPlan = await prisma.plan.findUnique({
    where: { name: "Starter" },
  });
  if (starterPlan) {
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    await prisma.subscription.upsert({
      where: { parentId: parent.id },
      update: {
        planId: starterPlan.id,
        status: "ACTIVE",
        expiresAt,
      },
      create: {
        parentId: parent.id,
        planId: starterPlan.id,
        status: "ACTIVE",
        expiresAt,
      },
    });
  }

  const mathSubject = await prisma.subject.findUnique({
    where: { name: "Mathématiques" },
    select: { id: true },
  });

  const existingSession = await prisma.session.findFirst({
    where: {
      tutorId: tutor.id,
      parentId: parent.id,
      childId: child.id,
      subjectId: mathSubject?.id,
    },
  });

  if (!existingSession && mathSubject) {
    const startTime = new Date();
    startTime.setDate(startTime.getDate() + 1);
    startTime.setHours(14, 0, 0, 0);
    const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);

    await prisma.session.create({
      data: {
        tutorId: tutor.id,
        parentId: parent.id,
        childId: child.id,
        subjectId: mathSubject.id,
        mode: "online",
        type: "individual",
        recurring: false,
        startTime,
        endTime,
        status: SessionStatus.SCHEDULED,
        price: 25,
      },
    });
  }

  return { superAdmin, tutorUser, parentUser, studentUser };
}

async function main() {
  await seedSubjects();
  await seedPlans();
  const users = await seedUsers();

  console.log("Seed completed successfully.");
  console.log("Seeded auth accounts:");
  console.table([
    {
      role: "SUPER_ADMIN",
      email: CREDENTIALS.superAdmin.email,
      password: CREDENTIALS.superAdmin.password,
    },
    {
      role: "TUTOR",
      email: CREDENTIALS.tutor.email,
      password: CREDENTIALS.tutor.password,
    },
    {
      role: "PARENT",
      email: CREDENTIALS.parent.email,
      password: CREDENTIALS.parent.password,
    },
    {
      role: "CHILD",
      email: CREDENTIALS.student.email,
      password: CREDENTIALS.student.password,
    },
  ]);
  console.log("User IDs:", {
    superAdminId: users.superAdmin.id,
    tutorUserId: users.tutorUser.id,
    parentUserId: users.parentUser.id,
    childUserId: users.studentUser.id,
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
