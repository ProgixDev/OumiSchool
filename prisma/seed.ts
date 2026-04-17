import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import {
  AccountStatus,
  ActivityType,
  CalendarEventType,
  NotificationType,
  SessionStatus,
  TutorApprovalStatus,
  UserRole,
} from "../src/shared/constants/enums";
import {
  BUCKET_RESOURCES,
  STORAGE_PREFIX_RESOURCES,
  buildStorageKey,
  uploadObject,
} from "../src/shared/storage/supabase-storage";
import { createClient } from "@supabase/supabase-js";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS ?? 12);

const CREDENTIALS = {
  admin: { email: "superadmin@email.com", password: "password123" },
  tutor: { email: "tutor@email.com", password: "password123" },
  parent: { email: "parent@email.com", password: "password123" },
  student: { email: "student@email.com", password: "password123" },
};

// ─── helpers ─────────────────────────────────────────────────────────────────

const hash = (p: string) => bcrypt.hash(p, BCRYPT_ROUNDS);
const ago = (days: number, hours = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hours);
  return d;
};
const fromNow = (days: number, hours = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(d.getHours() + hours);
  return d;
};

const SEED_ASSETS_DIR = path.resolve(__dirname, "seed-assets");

const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".html": "text/html",
};

async function wipeResourcesBucket() {
  console.log("🗑  Wiping Supabase resources bucket...");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set to seed",
    );
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.storage
    .from(BUCKET_RESOURCES)
    .list(STORAGE_PREFIX_RESOURCES, { limit: 1000 });
  if (error) throw error;
  if (!data?.length) return;
  const paths = data.map((f) => `${STORAGE_PREFIX_RESOURCES}/${f.name}`);
  const { error: removeError } = await client.storage
    .from(BUCKET_RESOURCES)
    .remove(paths);
  if (removeError) throw removeError;
}

async function uploadSeedAssets(
  uploaderId: string,
): Promise<Record<string, string>> {
  console.log("⬆️  Uploading seed assets to Supabase...");
  const filenames = fs.readdirSync(SEED_ASSETS_DIR);
  const keyByFilename: Record<string, string> = {};
  for (const filename of filenames) {
    const ext = path.extname(filename).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";
    const buffer = fs.readFileSync(path.join(SEED_ASSETS_DIR, filename));
    const key = buildStorageKey(STORAGE_PREFIX_RESOURCES, filename);
    await uploadObject(BUCKET_RESOURCES, key, buffer, {
      contentType,
      metadata: {
        uploaderId,
        entityType: "resource",
        originalName: filename,
        mimeType: contentType,
      },
    });
    keyByFilename[filename] = key;
  }
  return keyByFilename;
}

// ─── clear ───────────────────────────────────────────────────────────────────

async function clearAll() {
  console.log("🧹 Clearing existing data...");
  await prisma.calendarEventResource.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.resourceViewToken.deleteMany();
  await prisma.resourceEntitlement.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.messageRead.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.review.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.performanceRecord.deleteMany();
  await prisma.calendarEventResource.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.lessonMaterial.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.lessonSeries.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.revenue.deleteMany();
  await prisma.sessionChild.deleteMany();
  await prisma.session.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.payout.deleteMany();
  await prisma.tutorPayoutMethod.deleteMany();
  await prisma.favoriteTutor.deleteMany();
  await prisma.monthlyDownloadQuota.deleteMany();
  await prisma.paymentMethod.deleteMany();
  await prisma.availabilitySlot.deleteMany();
  await prisma.child.deleteMany();
  await prisma.tutor.deleteMany();
  await prisma.parent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.plan.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.platformSetting.deleteMany();
  await prisma.stripeEventLog.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.emailOtp.deleteMany();
  console.log("   ✓ Cleared\n");
}

// ─── platform setting ────────────────────────────────────────────────────────

async function seedPlatformSetting() {
  console.log("⚙️  Platform setting...");
  await prisma.platformSetting.create({ data: { commissionPct: 0.2 } });
}

// ─── subjects ────────────────────────────────────────────────────────────────

async function seedSubjects() {
  console.log("📚 Subjects...");
  const [math, francais, sciences, anglais] = await Promise.all([
    prisma.subject.create({
      data: { name: "Mathématiques", color: "#3B82F6", icon: "math" },
    }),
    prisma.subject.create({
      data: { name: "Français", color: "#EF4444", icon: "french" },
    }),
    prisma.subject.create({
      data: { name: "Sciences", color: "#10B981", icon: "science" },
    }),
    prisma.subject.create({
      data: { name: "Anglais", color: "#6366F1", icon: "english" },
    }),
  ]);
  return { math, francais, sciences, anglais };
}

// ─── plans ───────────────────────────────────────────────────────────────────

async function seedPlans() {
  console.log("💳 Plans...");
  const [starter, family, premium] = await Promise.all([
    prisma.plan.create({
      data: {
        id: "starter",
        name: "Starter",
        price: 29,
        description: "Plan d'entrée idéal pour un seul enfant.",
        features: [
          "1 enfant",
          "5 téléchargements / mois",
          "Accès aux ressources gratuites",
        ],
        maxChildren: 1,
        includesFreeResources: true,
        includesPaidResources: false,
        maxResourceDownloads: 5,
        hasPrioritySupport: false,
        hasAdvancedAnalytics: false,
      },
    }),
    prisma.plan.create({
      data: {
        id: "family",
        name: "Family",
        price: 59,
        description: "Parfait pour les familles avec plusieurs enfants.",
        features: [
          "Jusqu'à 3 enfants",
          "15 téléchargements / mois",
          "Ressources gratuites",
          "Support prioritaire",
        ],
        maxChildren: 3,
        includesFreeResources: true,
        includesPaidResources: false,
        maxResourceDownloads: 15,
        hasPrioritySupport: true,
        hasAdvancedAnalytics: false,
      },
    }),
    prisma.plan.create({
      data: {
        id: "premium",
        name: "Premium",
        price: 89,
        description: "L'offre complète pour les familles ambitieuses.",
        features: [
          "Enfants illimités",
          "Téléchargements illimités",
          "Ressources payantes incluses",
          "Support prioritaire",
          "Analyses avancées",
        ],
        maxChildren: null,
        includesFreeResources: true,
        includesPaidResources: true,
        maxResourceDownloads: 0,
        hasPrioritySupport: true,
        hasAdvancedAnalytics: true,
      },
    }),
  ]);
  return { starter, family, premium };
}

// ─── users & profiles ────────────────────────────────────────────────────────

async function seedUsers(
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
  plans: Awaited<ReturnType<typeof seedPlans>>,
) {
  console.log("👤 Users & profiles...");

  const pw = await hash("password123");

  // Admin
  const adminUser = await prisma.user.create({
    data: {
      email: CREDENTIALS.admin.email,
      passwordHash: pw,
      role: UserRole.ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });

  // Tutor — Karim Benali (all subjects)
  const tutorUser = await prisma.user.create({
    data: {
      email: CREDENTIALS.tutor.email,
      passwordHash: pw,
      role: UserRole.TUTOR,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });
  const tutor = await prisma.tutor.create({
    data: {
      userId: tutorUser.id,
      firstName: "Karim",
      lastName: "Benali",
      approvalStatus: TutorApprovalStatus.APPROVED,
      bio: "Professeur polyvalent passionné, 8 ans d'expérience à Casablanca. Mathématiques, Sciences, Français et Anglais — cycles 2 et 3.",
      hourlyRate: 25,
      subjects: ["Mathématiques", "Sciences", "Français", "Anglais"],
      languages: ["Français", "Arabe", "Anglais"],
      qualifications: [
        "Master en Mathématiques Appliquées – UCA Marrakech",
        "Certification CNED",
        "Cambridge CELTA",
      ],
      location: "Casablanca",
      experience: "8 ans",
      rating: 4.8,
      reviewsCount: 12,
      sessionPricing: {
        individual: { online: 25, presential: 30 },
        group: { online: 18, presential: 25, maxStudents: 4 },
      },
    },
  });
  await prisma.tutorPayoutMethod.create({
    data: {
      tutorId: tutor.id,
      type: "bank_transfer",
      label: "CIH Bank – Casablanca",
      accountDetails: { iban: "MA64 0000 0000 0000 0000 0000 00" },
      isDefault: true,
    },
  });

  // Parent — Yasmine Cheddadi (Starter plan)
  const parentUser = await prisma.user.create({
    data: {
      email: CREDENTIALS.parent.email,
      passwordHash: pw,
      role: UserRole.PARENT,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });
  const parent = await prisma.parent.create({
    data: {
      userId: parentUser.id,
      firstName: "Yasmine",
      lastName: "Cheddadi",
      phone: "+212661234567",
      location: "Casablanca",
      timezone: "Africa/Casablanca",
      preferredLanguage: "fr",
    },
  });
  await prisma.paymentMethod.create({
    data: {
      parentId: parent.id,
      type: "card",
      last4: "4242",
      expiryDate: "12/27",
      isDefault: true,
    },
  });
  await prisma.subscription.create({
    data: {
      parentId: parent.id,
      planId: plans.starter.id,
      status: "ACTIVE",
      startedAt: ago(15),
      expiresAt: fromNow(15),
    },
  });

  // Child — Amine Cheddadi (parent: Yasmine, CE2)
  const childUser = await prisma.user.create({
    data: {
      email: CREDENTIALS.student.email,
      passwordHash: pw,
      role: UserRole.CHILD,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    },
  });
  const child = await prisma.child.create({
    data: {
      userId: childUser.id,
      parentId: parent.id,
      name: "Amine Cheddadi",
      dateOfBirth: new Date("2015-03-12"),
      grade: "CE2",
      enrolledSubjects: [
        subjects.math.id,
        subjects.francais.id,
        subjects.sciences.id,
      ],
    },
  });

  // Favorite tutors
  await prisma.favoriteTutor.create({
    data: { parentId: parent.id, tutorId: tutor.id },
  });

  return {
    adminUser,
    tutorUser,
    tutor,
    parentUser,
    parent,
    childUser,
    child,
  };
}

// ─── availability ────────────────────────────────────────────────────────────

async function seedAvailability(users: Awaited<ReturnType<typeof seedUsers>>) {
  console.log("📅 Availability slots...");
  const { tutor } = users;

  // Mon–Fri 14:00–18:00, Sat 09:00–13:00
  const slots = [1, 2, 3, 4, 5].map((day) => ({
    tutorId: tutor.id,
    dayOfWeek: day,
    startTime: "14:00",
    endTime: "18:00",
    isActive: true,
  }));
  slots.push({
    tutorId: tutor.id,
    dayOfWeek: 6,
    startTime: "09:00",
    endTime: "13:00",
    isActive: true,
  });

  await prisma.availabilitySlot.createMany({ data: slots });
}

// ─── resources ───────────────────────────────────────────────────────────────

async function seedResources(
  users: Awaited<ReturnType<typeof seedUsers>>,
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
) {
  console.log("📄 Resources...");
  const { adminUser, tutorUser } = users;

  await wipeResourcesBucket();
  const assetKeys = await uploadSeedAssets(adminUser.id);
  const key = (filename: string): string => {
    const k = assetKeys[filename];
    if (!k) throw new Error(`Missing uploaded asset for ${filename}`);
    return k;
  };

  // Map all 17 upload files to meaningful resources
  const resources = await Promise.all([
    // ── PDFs ──────────────────────────────────────────────────────────────────

    // 1 — tutor — Math CE2
    prisma.resource.create({
      data: {
        title: "Exercices de fractions — CE2",
        description:
          "Série d'exercices progressifs sur les fractions : lecture, comparaison, addition et soustraction. Corrigés inclus.",
        subject: subjects.math.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1772926177693-ifidunmpbr.pdf"),
        fileSize: "1.2 MB",
        grade: "CE2",
        isPaid: false,
        tags: ["fractions", "exercices", "CE2", "mathématiques"],
        uploaderId: tutorUser.id,
        views: 142,
        downloads: 38,
      },
    }),

    // 2 — tutor — Math CM1
    prisma.resource.create({
      data: {
        title: "Problèmes de géométrie — CM1",
        description:
          "Fiches de problèmes sur les figures géométriques, périmètres et aires. Conforme au programme CM1.",
        subject: subjects.math.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1772926207712-m7b32jiwsdg.pdf"),
        fileSize: "980 KB",
        grade: "CM1",
        isPaid: false,
        tags: ["géométrie", "périmètre", "aire", "CM1"],
        uploaderId: tutorUser.id,
        views: 87,
        downloads: 22,
      },
    }),

    // 3 — tutor — Français CE2
    prisma.resource.create({
      data: {
        title: "Dictées progressives — CE1/CE2",
        description:
          "20 dictées thématiques de niveau CE1–CE2, classées par difficulté. Vocabulaire du quotidien et des saisons.",
        subject: subjects.francais.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1773005083664-endwqnsxmsd.pdf"),
        fileSize: "750 KB",
        grade: "CE2",
        isPaid: false,
        tags: ["dictée", "orthographe", "CE1", "CE2"],
        uploaderId: tutorUser.id,
        views: 203,
        downloads: 65,
      },
    }),

    // 4 — tutor — Français CM1
    prisma.resource.create({
      data: {
        title: "Conjugaison au présent et passé — CM1",
        description:
          "Tableaux de conjugaison et exercices d'application pour les temps du présent, imparfait et passé composé.",
        subject: subjects.francais.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1773005138836-mgvjtld5mrk.pdf"),
        fileSize: "640 KB",
        grade: "CM1",
        isPaid: false,
        tags: ["conjugaison", "présent", "passé composé", "CM1"],
        uploaderId: tutorUser.id,
        views: 178,
        downloads: 54,
      },
    }),

    // 5 — tutor — Sciences CM1
    prisma.resource.create({
      data: {
        title: "Les êtres vivants — Classification et cycle de vie",
        description:
          "Cours complet sur la classification des êtres vivants, les chaînes alimentaires et les cycles de vie. Schémas annotés.",
        subject: subjects.sciences.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1773317639441-w1mbkvyyr7.pdf"),
        fileSize: "1.8 MB",
        grade: "CM1",
        isPaid: false,
        tags: ["êtres vivants", "classification", "cycle de vie", "CM1"],
        uploaderId: tutorUser.id,
        views: 95,
        downloads: 29,
      },
    }),

    // 6 — admin — Anglais 5ème (free)
    prisma.resource.create({
      data: {
        title: "Vocabulaire Anglais — Niveau A2/B1",
        description:
          "Listes de vocabulaire thématiques pour les élèves de 5ème : famille, ville, voyages, environnement. Exercices de mémorisation.",
        subject: subjects.anglais.name,
        type: "document",
        status: "PUBLISHED",
        fileUrl: key("1773323249879-trmohx4fnc.pdf"),
        fileSize: "520 KB",
        grade: "5ème",
        isPaid: false,
        tags: ["vocabulaire", "A2", "B1", "5ème", "anglais"],
        uploaderId: adminUser.id,
        views: 312,
        downloads: 88,
      },
    }),

    // ── Videos ────────────────────────────────────────────────────────────────

    // 7 — tutor — Math CE2 video
    prisma.resource.create({
      data: {
        title: "Comprendre les fractions — Cours vidéo",
        description:
          "Vidéo pédagogique de 18 minutes expliquant les fractions de façon visuelle avec des exemples concrets du quotidien.",
        subject: subjects.math.name,
        type: "video",
        status: "PUBLISHED",
        fileUrl: key("1773006321653-89vi6823cxw.mp4"),
        fileSize: "124 MB",
        grade: "CE2",
        isPaid: false,
        tags: ["fractions", "vidéo", "CE2", "cours"],
        uploaderId: tutorUser.id,
        views: 341,
        downloads: 12,
      },
    }),

    // 8 — tutor — Sciences CM2 video
    prisma.resource.create({
      data: {
        title: "Les états de la matière — Expériences",
        description:
          "Vidéo illustrant les 3 états de la matière à travers des expériences simples : eau, vapeur, glace. Avec explications moléculaires.",
        subject: subjects.sciences.name,
        type: "video",
        status: "PUBLISHED",
        fileUrl: key("1773317754247-o1u3prmfvxd.mp4"),
        fileSize: "98 MB",
        grade: "CM2",
        isPaid: false,
        tags: ["matière", "états", "expérience", "CM2"],
        uploaderId: tutorUser.id,
        views: 189,
        downloads: 8,
      },
    }),

    // 9 — tutor — Français CM1 video
    prisma.resource.create({
      data: {
        title: "Lecture à voix haute — Technique et fluidité",
        description:
          "Séance de lecture guidée avec exercices de prononciation, rythme et expressivité. Extraits de textes littéraires adaptés CM1.",
        subject: subjects.francais.name,
        type: "video",
        status: "PUBLISHED",
        fileUrl: key("1773323590477-m7unct5yoq.mp4"),
        fileSize: "87 MB",
        grade: "CM1",
        isPaid: false,
        tags: ["lecture", "prononciation", "CM1", "littérature"],
        uploaderId: tutorUser.id,
        views: 156,
        downloads: 5,
      },
    }),

    // ── Interactive HTML (games) ───────────────────────────────────────────────

    // 10 — admin — Math game CE2 (isGame)
    prisma.resource.create({
      data: {
        title: "Jeu des multiplications — Tables de 1 à 10",
        description:
          "Jeu interactif pour mémoriser les tables de multiplication. Trois niveaux de difficulté, chronomètre et tableau de scores.",
        subject: subjects.math.name,
        type: "interactive",
        status: "PUBLISHED",
        fileUrl: key("1773262500477-wlqftffipha.html"),
        fileSize: "48 KB",
        grade: "CE2",
        isPaid: false,
        isGame: true,
        tags: ["multiplication", "tables", "jeu", "CE2", "interactif"],
        uploaderId: adminUser.id,
        views: 892,
        downloads: 0,
      },
    }),

    // 11 — admin — Français game CM1 (isGame)
    prisma.resource.create({
      data: {
        title: "Jeu de conjugaison — Le présent de l'indicatif",
        description:
          "Exercice interactif de conjugaison au présent avec correction immédiate. Verbes du 1er, 2ème et 3ème groupe.",
        subject: subjects.francais.name,
        type: "interactive",
        status: "PUBLISHED",
        fileUrl: key("1773317836457-lw273grces.html"),
        fileSize: "52 KB",
        grade: "CM1",
        isPaid: false,
        isGame: true,
        tags: ["conjugaison", "présent", "jeu", "CM1", "interactif"],
        uploaderId: adminUser.id,
        views: 734,
        downloads: 0,
      },
    }),

    // 12 — admin — Sciences CM2 (isGame, paid)
    prisma.resource.create({
      data: {
        title: "Quiz Scientifique — Le corps humain",
        description:
          "Quiz interactif premium sur l'anatomie humaine : organes, squelette, système digestif. 50 questions avec explications détaillées.",
        subject: subjects.sciences.name,
        type: "interactive",
        status: "PUBLISHED",
        fileUrl: key("1773870659878-keaqiqfnkr.html"),
        fileSize: "61 KB",
        grade: "CM2",
        isPaid: true,
        price: 490,
        isGame: true,
        tags: ["corps humain", "anatomie", "quiz", "CM2", "premium"],
        uploaderId: adminUser.id,
        views: 423,
        downloads: 0,
      },
    }),
  ]);

  return resources;
}

// ─── lessons ─────────────────────────────────────────────────────────────────

async function seedLessons(
  users: Awaited<ReturnType<typeof seedUsers>>,
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
  resources: Awaited<ReturnType<typeof seedResources>>,
) {
  console.log("📖 Lesson series & lessons...");
  const { tutor, tutorUser, parentUser } = users;
  const [resPdf1, resPdf2, , resPdf4, , , resVideo1, , resVideo3] = resources;

  // Series 1 — Math — Fractions CE2 (tutor-authored)
  const series1 = await prisma.lessonSeries.create({
    data: {
      tutorId: tutor.id,
      subjectId: subjects.math.id,
      title: "Fractions et Décimaux — CE2",
      description:
        "Série complète pour maîtriser les fractions et introduire les nombres décimaux en CE2.",
    },
  });
  const [l1_1, l1_2, l1_3] = await Promise.all([
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.math.id,
        seriesId: series1.id,
        title: "Introduction aux fractions",
        description:
          "Découvrir les fractions simples avec des représentations concrètes.",
        grade: "CE2",
        orderInSeries: 1,
      },
    }),
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.math.id,
        seriesId: series1.id,
        title: "Additionner et soustraire des fractions",
        description: "Opérations sur les fractions de même dénominateur.",
        grade: "CE2",
        orderInSeries: 2,
      },
    }),
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.math.id,
        seriesId: series1.id,
        title: "Problèmes avec des fractions",
        description:
          "Résolution de problèmes concrets impliquant les fractions.",
        grade: "CE2",
        orderInSeries: 3,
      },
    }),
  ]);
  await prisma.lessonMaterial.createMany({
    data: [
      {
        lessonId: l1_1.id,
        title: "Fiche d'exercices fractions",
        resourceId: resPdf1.id,
      },
      {
        lessonId: l1_2.id,
        title: "Vidéo — Comprendre les fractions",
        resourceId: resVideo1.id,
      },
      {
        lessonId: l1_3.id,
        title: "Problèmes de géométrie (complémentaire)",
        resourceId: resPdf2.id,
      },
    ],
  });

  // Series 2 — Français — Grammaire CM1 (tutor-authored)
  const series2 = await prisma.lessonSeries.create({
    data: {
      tutorId: tutor.id,
      subjectId: subjects.francais.id,
      title: "Grammaire et Expression Écrite — CM1",
      description:
        "Programme complet de grammaire et rédaction pour les élèves de CM1.",
    },
  });
  const [l2_1, l2_2, l2_3] = await Promise.all([
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.francais.id,
        seriesId: series2.id,
        title: "La phrase complexe",
        description:
          "Reconnaître et construire des phrases complexes avec subordination.",
        grade: "CM1",
        orderInSeries: 1,
      },
    }),
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.francais.id,
        seriesId: series2.id,
        title: "Les temps du passé",
        description:
          "Imparfait, passé composé et plus-que-parfait dans les textes narratifs.",
        grade: "CM1",
        orderInSeries: 2,
      },
    }),
    prisma.lesson.create({
      data: {
        userId: tutorUser.id,
        subjectId: subjects.francais.id,
        seriesId: series2.id,
        title: "Rédiger un texte narratif",
        description:
          "Techniques de rédaction : structure, connecteurs logiques, vocabulaire.",
        grade: "CM1",
        orderInSeries: 3,
      },
    }),
  ]);
  await prisma.lessonMaterial.createMany({
    data: [
      {
        lessonId: l2_1.id,
        title: "Dictées progressives",
        resourceId: resPdf1.id,
      },
      {
        lessonId: l2_2.id,
        title: "Fiche conjugaison passé",
        resourceId: resPdf4.id,
      },
      {
        lessonId: l2_3.id,
        title: "Vidéo lecture à voix haute",
        resourceId: resVideo3.id,
      },
    ],
  });

  // Parent-authored lessons (parents can now create their own reusable lessons)
  const [parentLesson1, parentLesson2] = await Promise.all([
    prisma.lesson.create({
      data: {
        userId: parentUser.id,
        subjectId: subjects.math.id,
        title: "Révision fractions — à la maison",
        description:
          "Petite révision autonome des fractions simples. À faire en 20 minutes avec les fiches jointes.",
        grade: "CE2",
      },
    }),
    prisma.lesson.create({
      data: {
        userId: parentUser.id,
        subjectId: subjects.francais.id,
        title: "Lecture du soir",
        description:
          "Lecture à voix haute d'un court texte puis questions de compréhension.",
        grade: "CM1",
      },
    }),
  ]);
  await prisma.lessonMaterial.createMany({
    data: [
      {
        lessonId: parentLesson1.id,
        title: "Fiche de révision fractions",
        resourceId: resPdf1.id,
      },
      {
        lessonId: parentLesson2.id,
        title: "Support vidéo — lecture expressive",
        resourceId: resVideo3.id,
      },
    ],
  });

  // ─── Platform catalog — broad grade/subject coverage ───────────────────────
  // Client feedback (V3-P4b): parent "assigner leçon" list too thin. Seeded
  // lessons across every grade × core subject so picker shows relevant content
  // for any child's grade.
  const grades = [
    "CP",
    "CE1",
    "CE2",
    "CM1",
    "CM2",
    "6ème",
    "5ème",
    "4ème",
    "3ème",
  ] as const;

  const subjectCatalog: Array<{
    subject: (typeof subjects)[keyof typeof subjects];
    topics: Record<(typeof grades)[number], string[]>;
  }> = [
    {
      subject: subjects.math,
      topics: {
        CP: [
          "Les nombres jusqu'à 20",
          "Additions simples",
          "Les formes géométriques",
        ],
        CE1: [
          "Les nombres jusqu'à 100",
          "Tables d'addition",
          "Longueurs et mesures",
        ],
        CE2: [
          "Les tables de multiplication",
          "Les angles",
          "Résolution de problèmes",
        ],
        CM1: ["Fractions simples", "Division posée", "Aires et périmètres"],
        CM2: ["Nombres décimaux", "Proportionnalité", "Volumes et solides"],
        "6ème": [
          "Nombres relatifs",
          "Statistiques descriptives",
          "Constructions géométriques",
        ],
        "5ème": [
          "Expressions littérales",
          "Symétries",
          "Probabilités (introduction)",
        ],
        "4ème": [
          "Théorème de Pythagore",
          "Puissances",
          "Proportionnalité avancée",
        ],
        "3ème": ["Théorème de Thalès", "Trigonométrie", "Fonctions affines"],
      },
    },
    {
      subject: subjects.francais,
      topics: {
        CP: [
          "Apprendre à lire les syllabes",
          "Découvrir l'alphabet",
          "Écrire son prénom",
        ],
        CE1: [
          "Reconnaître le verbe",
          "Le pluriel des noms",
          "Lecture compréhension",
        ],
        CE2: [
          "Les homophones grammaticaux",
          "Le présent de l'indicatif",
          "Rédiger un récit",
        ],
        CM1: ["La phrase complexe", "Les temps du passé", "Texte descriptif"],
        CM2: [
          "Conjugaison au futur simple",
          "Accord du participe passé",
          "Argumentation",
        ],
        "6ème": [
          "Classes grammaticales",
          "Récit mythologique",
          "Vocabulaire de l'aventure",
        ],
        "5ème": ["Textes du Moyen Âge", "Subordonnées", "Comédie et théâtre"],
        "4ème": [
          "Le réalisme en littérature",
          "Discours rapporté",
          "Lettre argumentative",
        ],
        "3ème": [
          "Textes autobiographiques",
          "Figures de style",
          "Brevet — méthode",
        ],
      },
    },
    {
      subject: subjects.sciences,
      topics: {
        CP: ["Les saisons", "Mon corps", "Les animaux domestiques"],
        CE1: ["Le cycle de l'eau", "Alimentation équilibrée", "Les plantes"],
        CE2: [
          "États de la matière",
          "Système solaire — introduction",
          "Écosystèmes locaux",
        ],
        CM1: [
          "Circuits électriques simples",
          "Digestion humaine",
          "Volcans et séismes",
        ],
        CM2: [
          "Reproduction des plantes",
          "Énergie et environnement",
          "Chaîne alimentaire",
        ],
        "6ème": [
          "Cellule du vivant",
          "Mesurer la température",
          "Classification des espèces",
        ],
        "5ème": [
          "Respiration et circulation",
          "Mélanges et solutions",
          "Météorologie",
        ],
        "4ème": [
          "Reproduction humaine",
          "Atomes et molécules",
          "Énergie cinétique",
        ],
        "3ème": ["Génétique — ADN", "Réactions chimiques", "Défis climatiques"],
      },
    },
    {
      subject: subjects.anglais,
      topics: {
        CP: ["Greetings and colors", "Numbers 1–10", "Animals vocabulary"],
        CE1: ["Family members", "Days of the week", "Simple questions"],
        CE2: ["Present simple (to be)", "Food vocabulary", "At school"],
        CM1: ["Present simple verbs", "Telling the time", "Daily routines"],
        CM2: ["Past simple", "Describing places", "Holidays abroad"],
        "6ème": [
          "Present continuous",
          "Meeting new people",
          "London landmarks",
        ],
        "5ème": [
          "Past simple vs continuous",
          "Giving directions",
          "Food in the UK",
        ],
        "4ème": ["Present perfect", "Modal verbs", "Environmental issues"],
        "3ème": [
          "Conditional sentences",
          "Brevet oral — tips",
          "Famous English speeches",
        ],
      },
    },
  ];

  for (const { subject, topics } of subjectCatalog) {
    for (const grade of grades) {
      const titles = topics[grade];
      await Promise.all(
        titles.map((title) =>
          prisma.lesson.create({
            data: {
              userId: tutorUser.id,
              subjectId: subject.id,
              title,
              description: `Leçon ${subject.name} — ${grade}.`,
              grade,
            },
          }),
        ),
      );
    }
  }

  return {
    series: [series1, series2],
    lessons: [l1_1, l1_2, l1_3, l2_1, l2_2, l2_3],
    parentLessons: [parentLesson1, parentLesson2],
  };
}

// ─── sessions ────────────────────────────────────────────────────────────────

async function seedSessions(
  users: Awaited<ReturnType<typeof seedUsers>>,
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
) {
  console.log("🎓 Sessions...");
  const { tutor, parent, child } = users;

  const sessions = await Promise.all([
    // 1 — COMPLETED: Math, 2 weeks ago
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.math.id,
        mode: "online",
        type: "individual",
        startTime: ago(14, -14),
        endTime: ago(14, -15),
        status: SessionStatus.COMPLETED,
        price: 25,
        meetingLink: "https://meet.google.com/abc-defg-hij",
        completedAt: ago(14, -15),
      },
    }),

    // 2 — COMPLETED: Français, 10 days ago
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.francais.id,
        mode: "online",
        type: "individual",
        startTime: ago(10, -10),
        endTime: ago(10, -11),
        status: SessionStatus.COMPLETED,
        price: 25,
        meetingLink: "https://meet.google.com/klm-nopq-rst",
        completedAt: ago(10, -11),
      },
    }),

    // 3 — COMPLETED: Sciences, 5 days ago
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.sciences.id,
        mode: "online",
        type: "individual",
        startTime: ago(5, -15),
        endTime: ago(5, -16),
        status: SessionStatus.COMPLETED,
        price: 25,
        meetingLink: "https://meet.google.com/uvw-xyz1-234",
        completedAt: ago(5, -16),
      },
    }),

    // 4 — SCHEDULED: Math, in 2 days
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.math.id,
        mode: "online",
        type: "individual",
        startTime: fromNow(2, 14),
        endTime: fromNow(2, 15),
        status: SessionStatus.SCHEDULED,
        price: 25,
        meetingLink: "https://meet.google.com/567-8901-234",
      },
    }),

    // 5 — ACCEPTED: Français, in 5 days
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.francais.id,
        mode: "presential",
        type: "individual",
        startTime: fromNow(5, 10),
        endTime: fromNow(5, 11),
        status: SessionStatus.ACCEPTED,
        price: 30,
      },
    }),

    // 6 — REQUESTED: Sciences, in 7 days
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.sciences.id,
        mode: "online",
        type: "individual",
        startTime: fromNow(7, 14),
        endTime: fromNow(7, 15),
        status: SessionStatus.REQUESTED,
        price: 25,
      },
    }),

    // 7 — CANCELLED: Math, 8 days ago
    prisma.session.create({
      data: {
        tutorId: tutor.id,
        childId: child.id,
        parentId: parent.id,
        subjectId: subjects.math.id,
        mode: "online",
        type: "individual",
        startTime: ago(8, -14),
        endTime: ago(8, -15),
        status: SessionStatus.CANCELLED,
        price: 25,
        cancelledAt: ago(9),
      },
    }),
  ]);

  return sessions;
}

// ─── revenue ─────────────────────────────────────────────────────────────────

async function seedRevenue(
  sessions: Awaited<ReturnType<typeof seedSessions>>,
  users: Awaited<ReturnType<typeof seedUsers>>,
) {
  console.log("💰 Revenue...");
  const [s1, s2, s3] = sessions;
  const { tutor } = users;

  await prisma.revenue.createMany({
    data: [
      {
        tutorId: tutor.id,
        sessionId: s1.id,
        gross: 25,
        commission: 5,
        net: 20,
        createdAt: s1.completedAt!,
      },
      {
        tutorId: tutor.id,
        sessionId: s2.id,
        gross: 25,
        commission: 5,
        net: 20,
        createdAt: s2.completedAt!,
      },
      {
        tutorId: tutor.id,
        sessionId: s3.id,
        gross: 25,
        commission: 5,
        net: 20,
        createdAt: s3.completedAt!,
      },
    ],
  });
}

// ─── performance records ─────────────────────────────────────────────────────

async function seedPerformanceRecords(
  users: Awaited<ReturnType<typeof seedUsers>>,
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
) {
  console.log("📊 Performance records...");
  const { child } = users;

  await prisma.performanceRecord.createMany({
    data: [
      // Math
      {
        childId: child.id,
        subjectId: subjects.math.id,
        activityType: ActivityType.LESSON,
        title: "Introduction aux fractions",
        score: 85,
        attended: true,
        recordedAt: ago(14),
      },
      {
        childId: child.id,
        subjectId: subjects.math.id,
        activityType: ActivityType.QUIZ,
        title: "Quiz tables de multiplication",
        score: 92,
        attended: true,
        recordedAt: ago(10),
      },
      {
        childId: child.id,
        subjectId: subjects.math.id,
        activityType: ActivityType.EXERCISE,
        title: "Exercices de géométrie",
        score: 78,
        attended: true,
        recordedAt: ago(6),
      },
      {
        childId: child.id,
        subjectId: subjects.math.id,
        activityType: ActivityType.EXERCISE,
        title: "Problèmes fractions",
        score: 90,
        attended: true,
        recordedAt: ago(2),
      },
      // Sciences
      {
        childId: child.id,
        subjectId: subjects.sciences.id,
        activityType: ActivityType.LESSON,
        title: "Les états de la matière",
        score: 88,
        attended: true,
        recordedAt: ago(5),
      },
      {
        childId: child.id,
        subjectId: subjects.sciences.id,
        activityType: ActivityType.RESOURCE,
        title: "Vidéo : Êtres vivants",
        score: null,
        attended: true,
        recordedAt: ago(3),
      },
      // Français
      {
        childId: child.id,
        subjectId: subjects.francais.id,
        activityType: ActivityType.LESSON,
        title: "La phrase complexe",
        score: 74,
        attended: true,
        recordedAt: ago(12),
      },
      {
        childId: child.id,
        subjectId: subjects.francais.id,
        activityType: ActivityType.QUIZ,
        title: "Dictée de contrôle",
        score: 81,
        attended: true,
        recordedAt: ago(7),
      },
      {
        childId: child.id,
        subjectId: subjects.francais.id,
        activityType: ActivityType.RESOURCE,
        title: "Jeu conjugaison interactif",
        score: 85,
        attended: true,
        recordedAt: ago(1),
      },
    ],
  });
}

// ─── resource entitlements ────────────────────────────────────────────────────

async function seedEntitlements(
  users: Awaited<ReturnType<typeof seedUsers>>,
  resources: Awaited<ReturnType<typeof seedResources>>,
) {
  console.log("🔑 Orders & entitlements...");
  const { parent } = users;
  const sciencesQuiz = resources[11]; // resource #12 — paid, Sciences

  const order = await prisma.order.create({
    data: {
      parentId: parent.id,
      type: "RESOURCE",
      status: "PAID",
      amount: sciencesQuiz.price!,
      currency: "eur",
      items: {
        create: [
          {
            resourceId: sciencesQuiz.id,
            description: sciencesQuiz.title,
            unitAmount: sciencesQuiz.price!,
            quantity: 1,
          },
        ],
      },
    },
  });

  await prisma.resourceEntitlement.createMany({
    data: [
      { parentId: parent.id, resourceId: sciencesQuiz.id, orderId: order.id },
    ],
  });
}

// ─── AI chat sessions ─────────────────────────────────────────────────────────

async function seedChatSessions(users: Awaited<ReturnType<typeof seedUsers>>) {
  console.log("🤖 AI chat sessions...");
  const { tutorUser, parentUser, childUser } = users;

  // Parent chat session
  const parentSession = await prisma.chatSession.create({
    data: {
      userId: parentUser.id,
      role: "parent",
      title: "Suivi scolaire — Amine",
      status: "active",
    },
  });
  await prisma.chatMessage.createMany({
    data: [
      {
        sessionId: parentSession.id,
        role: "user",
        content:
          "Comment puis-je aider Amine à mieux comprendre les fractions ?",
        createdAt: ago(3),
      },
      {
        sessionId: parentSession.id,
        role: "assistant",
        content:
          "Bonjour ! Pour aider Amine à mieux comprendre les fractions, je vous recommande de commencer par des manipulations concrètes : couper une pizza ou une pomme en parts égales. Ensuite, les exercices progressifs dans la fiche que Karim lui a fournie seront parfaits. Voici quelques stratégies...",
        tokens: 142,
        createdAt: ago(3),
      },
      {
        sessionId: parentSession.id,
        role: "user",
        content: "Et pour la conjugaison, il a du mal aussi.",
        createdAt: ago(3),
      },
      {
        sessionId: parentSession.id,
        role: "assistant",
        content:
          "Pour la conjugaison, le jeu interactif dans la bibliothèque est excellent ! La répétition espacée est très efficace pour les temps du passé. Je suggère 10 minutes par jour plutôt qu'une longue session le week-end.",
        tokens: 98,
        createdAt: ago(3),
      },
    ],
  });

  // Tutor chat session
  const tutorSession = await prisma.chatSession.create({
    data: {
      userId: tutorUser.id,
      role: "tutor",
      title: "Préparer une séquence sur les fractions",
      status: "active",
    },
  });
  await prisma.chatMessage.createMany({
    data: [
      {
        sessionId: tutorSession.id,
        role: "user",
        content:
          "Aide-moi à créer une progression pédagogique sur les fractions pour des élèves de CE2.",
        createdAt: ago(5),
      },
      {
        sessionId: tutorSession.id,
        role: "assistant",
        content:
          "Voici une progression sur 4 séances pour des CE2 :\n\n**Séance 1** : Notion de partage équitable — manipulations concrètes\n**Séance 2** : Écriture et lecture des fractions\n**Séance 3** : Fractions sur une droite graduée\n**Séance 4** : Comparaison de fractions de même dénominateur\n\nVoulez-vous que je détaille l'une des séances ?",
        tokens: 187,
        createdAt: ago(5),
      },
      {
        sessionId: tutorSession.id,
        role: "user",
        content: "Oui, détaille la séance 2 avec des activités concrètes.",
        createdAt: ago(5),
      },
      {
        sessionId: tutorSession.id,
        role: "assistant",
        content:
          "**Séance 2 : Écriture et lecture des fractions (45 min)**\n\nObjectif : Savoir écrire et lire une fraction simple.\n\n🔴 Mise en situation (10 min) : Présenter des figures partagées (cercles, rectangles). Demander quelle partie est coloriée.\n\n🟡 Phase d'apprentissage (15 min) : Introduire le numérateur et le dénominateur avec des exemples visuels.\n\n🟢 Exercices guidés (15 min) : Relier des figures à leur fraction écrite.\n\n⚪ Bilan (5 min) : Correction collective et reformulation.",
        tokens: 203,
        createdAt: ago(5),
      },
    ],
  });

  // Child chat session
  const childSession = await prisma.chatSession.create({
    data: {
      userId: childUser.id,
      role: "child",
      title: "Aide pour les fractions",
      status: "active",
    },
  });
  await prisma.chatMessage.createMany({
    data: [
      {
        sessionId: childSession.id,
        role: "user",
        content: "Je comprends pas les fractions, c'est quoi 1/2 ?",
        createdAt: ago(2),
      },
      {
        sessionId: childSession.id,
        role: "assistant",
        content:
          "Salut Amine ! 😊 Imagine une pizza coupée en 2 parts égales. Si tu prends 1 part, tu as pris 1/2 de la pizza ! Le chiffre en bas (2) c'est le nombre de parts au total, et le chiffre en haut (1) c'est combien tu en as pris. Tu comprends mieux ?",
        tokens: 89,
        createdAt: ago(2),
      },
      {
        sessionId: childSession.id,
        role: "user",
        content: "Oui ! Et 3/4 c'est comme si j'ai 3 parts sur 4 ?",
        createdAt: ago(2),
      },
      {
        sessionId: childSession.id,
        role: "assistant",
        content:
          "Exactement ! Bravo Amine 🎉 Tu as très bien compris ! 3/4 c'est 3 parts sur 4 parts au total. Si tu as une barre de chocolat coupée en 4, et que tu en manges 3, tu as mangé 3/4 de la barre. Tu veux qu'on fasse un petit exercice ensemble ?",
        tokens: 95,
        createdAt: ago(2),
      },
    ],
  });
}

// ─── calendar events ──────────────────────────────────────────────────────────

async function seedCalendarEvents(
  users: Awaited<ReturnType<typeof seedUsers>>,
  subjects: Awaited<ReturnType<typeof seedSubjects>>,
  resources: Awaited<ReturnType<typeof seedResources>>,
  parentLessons: Awaited<ReturnType<typeof seedLessons>>["parentLessons"],
) {
  console.log("📆 Calendar events (self-directed sessions)...");
  const { child } = users;
  const [resPdf1, , resPdf3, , , , resVideo1, , resVideo3] = resources;
  const [parentLessonMath, parentLessonReading] = parentLessons;

  // Self-directed Math revision — linked to parent lesson
  const ev1 = await prisma.calendarEvent.create({
    data: {
      childId: child.id,
      title: "Révision — Fractions CE2",
      description:
        "Revoir les exercices de fractions et regarder la vidéo explicative avant le prochain cours avec Karim.",
      startTime: fromNow(1, 15),
      endTime: fromNow(1, 16),
      type: CalendarEventType.SELF_DIRECTED,
      subjectId: subjects.math.id,
      color: "#3B82F6",
      lessonId: parentLessonMath.id,
    },
  });
  await prisma.calendarEventResource.createMany({
    data: [
      { calendarEventId: ev1.id, resourceId: resPdf1.id },
      { calendarEventId: ev1.id, resourceId: resVideo1.id },
    ],
  });

  // Self-directed Français — linked to parent lesson
  const ev2 = await prisma.calendarEvent.create({
    data: {
      childId: child.id,
      title: "Lecture et compréhension de texte",
      description:
        "Pratiquer la lecture à voix haute avec la vidéo avant la prochaine séance.",
      startTime: fromNow(2, 10),
      endTime: fromNow(2, 11),
      type: CalendarEventType.SELF_DIRECTED,
      subjectId: subjects.francais.id,
      color: "#EF4444",
      lessonId: parentLessonReading.id,
    },
  });
  await prisma.calendarEventResource.createMany({
    data: [
      { calendarEventId: ev2.id, resourceId: resPdf3.id },
      { calendarEventId: ev2.id, resourceId: resVideo3.id },
    ],
  });

  // Regular event
  await prisma.calendarEvent.create({
    data: {
      childId: child.id,
      title: "Cours de rattrapage — Sciences",
      description: "Session de révision programmée par Karim.",
      startTime: fromNow(4, 14),
      endTime: fromNow(4, 15),
      type: CalendarEventType.EVENT,
      subjectId: subjects.sciences.id,
      color: "#10B981",
    },
  });
}

// ─── conversations & messages ────────────────────────────────────────────────

async function seedConversations(users: Awaited<ReturnType<typeof seedUsers>>) {
  console.log("💬 Conversations & messages...");
  const { parentUser, tutorUser } = users;

  const conv = await prisma.conversation.create({ data: {} });
  await prisma.conversationParticipant.createMany({
    data: [
      { conversationId: conv.id, userId: parentUser.id },
      { conversationId: conv.id, userId: tutorUser.id },
    ],
  });
  await prisma.message.createMany({
    data: [
      {
        conversationId: conv.id,
        senderId: parentUser.id,
        content:
          "Bonjour Karim, Amine a bien aimé sa dernière session ! Il a l'air de mieux comprendre les fractions.",
        createdAt: ago(5),
      },
      {
        conversationId: conv.id,
        senderId: tutorUser.id,
        content:
          "Bonjour Yasmine ! Oui, Amine progresse vraiment bien. Il est très attentif. Pour la prochaine séance, je compte introduire la soustraction de fractions. Je lui ai déjà laissé des exercices préparatoires.",
        createdAt: ago(5),
      },
      {
        conversationId: conv.id,
        senderId: parentUser.id,
        content:
          "Parfait, merci pour le suivi. On se retrouve dans 2 jours alors !",
        createdAt: ago(4),
      },
    ],
  });
}

// ─── reviews ─────────────────────────────────────────────────────────────────

async function seedReviews(
  users: Awaited<ReturnType<typeof seedUsers>>,
  sessions: Awaited<ReturnType<typeof seedSessions>>,
) {
  console.log("⭐ Reviews...");
  const { tutor, parent, child } = users;
  const [s1, s2, s3] = sessions;

  await prisma.review.createMany({
    data: [
      {
        tutorId: tutor.id,
        parentId: parent.id,
        childId: child.id,
        sessionId: s1.id,
        rating: 5,
        comment:
          "Karim est un professeur exceptionnel ! Amine comprend enfin les fractions grâce à ses explications claires et ses exercices bien adaptés. On recommande vivement !",
        createdAt: ago(13),
      },
      {
        tutorId: tutor.id,
        parentId: parent.id,
        childId: child.id,
        sessionId: s2.id,
        rating: 5,
        comment:
          "Très bonne séance de français. Karim adapte bien sa pédagogie selon la matière. Amine gagne en confiance.",
        createdAt: ago(9),
      },
      {
        tutorId: tutor.id,
        parentId: parent.id,
        childId: child.id,
        sessionId: s3.id,
        rating: 4,
        comment:
          "Bon cours de sciences, les expériences illustrées rendent les concepts très concrets. Quelques minutes supplémentaires de révision en fin de séance seraient appréciées.",
        createdAt: ago(4),
      },
    ],
  });

  await prisma.tutor.update({
    where: { id: tutor.id },
    data: { rating: 4.85, reviewsCount: 14 },
  });
}

// ─── payouts ──────────────────────────────────────────────────────────────────

async function seedPayouts(users: Awaited<ReturnType<typeof seedUsers>>) {
  console.log("🏦 Payouts...");
  const { tutor } = users;

  await prisma.payout.createMany({
    data: [
      {
        tutorId: tutor.id,
        amount: 40,
        method: "bank_transfer",
        reference: "PAYOUT-2024-001",
        periodStart: ago(21),
        periodEnd: ago(7),
        paidAt: ago(5),
        status: "PAID",
        createdAt: ago(6),
      },
      {
        tutorId: tutor.id,
        amount: 20,
        method: "bank_transfer",
        reference: "PAYOUT-2024-002",
        periodStart: ago(7),
        periodEnd: ago(0),
        status: "RECORDED",
        createdAt: ago(1),
      },
    ],
  });
}

// ─── notifications ────────────────────────────────────────────────────────────

async function seedNotifications(users: Awaited<ReturnType<typeof seedUsers>>) {
  console.log("🔔 Notifications...");
  const { parentUser, tutorUser, childUser } = users;

  await prisma.notification.createMany({
    data: [
      // Parent
      {
        userId: parentUser.id,
        type: NotificationType.SESSION_COMPLETED,
        payload: {
          message:
            "La séance de Mathématiques d'Amine avec Karim Benali est terminée.",
        },
        read: true,
        createdAt: ago(14),
      },
      {
        userId: parentUser.id,
        type: NotificationType.SESSION_COMPLETED,
        payload: {
          message:
            "La séance de Français d'Amine avec Karim Benali est terminée.",
        },
        read: true,
        createdAt: ago(10),
      },
      {
        userId: parentUser.id,
        type: NotificationType.SESSION_SCHEDULED,
        payload: {
          message: "La prochaine séance d'Amine est confirmée dans 2 jours.",
        },
        read: false,
        createdAt: ago(1),
      },
      {
        userId: parentUser.id,
        type: NotificationType.NEW_MESSAGE,
        payload: { message: "Nouveau message de Karim Benali." },
        read: false,
        createdAt: ago(4),
      },
      // Tutor
      {
        userId: tutorUser.id,
        type: NotificationType.PAYMENT_RECEIVED,
        payload: {
          message: "Paiement reçu : 25€ pour la séance avec Amine Cheddadi.",
        },
        read: true,
        createdAt: ago(14),
      },
      {
        userId: tutorUser.id,
        type: NotificationType.REVIEW_RECEIVED,
        payload: {
          message: "Yasmine Cheddadi vous a laissé un avis 5 étoiles !",
        },
        read: true,
        createdAt: ago(13),
      },
      {
        userId: tutorUser.id,
        type: NotificationType.SESSION_REQUESTED,
        payload: {
          message: "Nouvelle demande de séance de Sciences d'Amine Cheddadi.",
        },
        read: false,
        createdAt: ago(0),
      },
      {
        userId: tutorUser.id,
        type: NotificationType.TUTOR_APPROVED,
        payload: {
          message:
            "Votre profil de tuteur a été approuvé par l'administration OumiSchool.",
        },
        read: true,
        createdAt: ago(90),
      },
      // Child
      {
        userId: childUser.id,
        type: NotificationType.SESSION_SCHEDULED,
        payload: {
          message:
            "Ton prochain cours de Mathématiques avec Karim est dans 2 jours !",
        },
        read: false,
        createdAt: ago(1),
      },
    ],
  });
}

// ─── refresh child aggregates ─────────────────────────────────────────────────

async function refreshAggregates(childId: string) {
  const records = await prisma.performanceRecord.findMany({
    where: { childId },
  });
  if (records.length === 0) return;

  const scored = records.filter((r) => r.score !== null);
  const avgScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((sum, r) => sum + (r.score ?? 0), 0) / scored.length,
        )
      : 0;
  const attendanceRate = Math.round(
    (records.filter((r) => r.attended).length / records.length) * 100,
  );
  const enrolledSubjects = [...new Set(records.map((r) => r.subjectId))];

  await prisma.child.update({
    where: { id: childId },
    data: { avgScore, attendanceRate, enrolledSubjects },
  });
}

// ─── main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 OumiSchool — Seed\n" + "─".repeat(40));

  await clearAll();
  await seedPlatformSetting();
  const subjects = await seedSubjects();
  const plans = await seedPlans();
  const users = await seedUsers(subjects, plans);
  await seedAvailability(users);
  const resources = await seedResources(users, subjects);
  const { parentLessons } = await seedLessons(users, subjects, resources);
  const sessions = await seedSessions(users, subjects);
  await seedRevenue(sessions, users);
  await seedPerformanceRecords(users, subjects);
  await seedEntitlements(users, resources);
  await seedChatSessions(users);
  await seedCalendarEvents(users, subjects, resources, parentLessons);
  await seedConversations(users);
  await seedReviews(users, sessions);
  await seedPayouts(users);
  await seedNotifications(users);

  console.log("📈 Refreshing child aggregates...");
  await refreshAggregates(users.child.id);

  console.log("\n" + "─".repeat(40));
  console.log("✅ Seed complete!\n");
  console.table([
    {
      role: "ADMIN",
      email: CREDENTIALS.admin.email,
      password: CREDENTIALS.admin.password,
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
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
  })
  .finally(() => prisma.$disconnect());
