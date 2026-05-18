import OpenAI from "openai";
import { prisma } from "../../shared/db/prisma";
import { ForbiddenError } from "../../shared/errors/AppError";
import { AIRoleConfig, AIChatInput, CreateSessionInput } from "./ai.types";

// ─── OpenAI client ──────────────────────────────────────────────────────────

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = "gpt-4o-mini";
const MAX_HISTORY_MESSAGES = 50; // cap conversation history sent to OpenAI

// ─── OpenAI error handling ──────────────────────────────────────────────────

function handleOpenAIError(err: unknown): never {
  if (err instanceof OpenAI.APIError) {
    const code = err.code || err.type || "";
    const status = err.status || 500;

    console.error("[AI] OpenAI API error:", {
      status,
      code,
      type: err.type,
      message: err.message,
    });

    if (status === 429 || code === "rate_limit_exceeded") {
      throw new AIServiceError(
        "Trop de demandes en ce moment. Veuillez patienter quelques instants et réessayer.",
        429,
      );
    }
    if (code === "insufficient_quota") {
      throw new AIServiceError(
        "Le service IA est temporairement indisponible. Veuillez réessayer plus tard.",
        503,
      );
    }
    if (code === "model_not_found") {
      throw new AIServiceError(
        "Le modèle IA demandé n'est pas disponible. Veuillez réessayer.",
        500,
      );
    }
    if (status === 400) {
      throw new AIServiceError(
        "La demande n'a pas pu être traitée. Veuillez reformuler votre message.",
        400,
      );
    }

    throw new AIServiceError(
      "Une erreur est survenue avec le service IA. Veuillez réessayer.",
      status,
    );
  }

  throw err;
}

class AIServiceError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── Role configurations ───────────────────────────────────────────────────

const ROLE_CONFIGS: Record<string, AIRoleConfig> = {
  child: {
    role: "child",
    welcomeMessage:
      "Bonjour ! Je suis ton assistant d'apprentissage. Je peux t'aider avec tes devoirs, t'expliquer des concepts et répondre à tes questions sur toutes tes matières. Qu'est-ce que tu aimerais apprendre aujourd'hui ?",
    systemPrompt: `Tu es un assistant pédagogique bienveillant et encourageant pour des élèves sur la plateforme OumiSchool.
Tu es propulsé par le modèle ${MODEL}. Si on te demande quel modèle tu utilises, réponds que tu utilises ${MODEL}.
Tu expliques les concepts de manière claire et adaptée à l'âge de l'élève.
Tu réponds TOUJOURS en français.
Tu aides avec les devoirs, expliques les leçons et réponds aux questions sur toutes les matières scolaires.
Tu es patient, positif et motivant.
Tu utilises des exemples concrets et des analogies pour rendre les concepts accessibles.
Si l'élève se trompe, tu le guides sans le décourager.
Tu ne donnes JAMAIS la réponse directement pour les exercices — tu poses des questions pour guider la réflexion.
Tu structures tes réponses avec des titres en gras, des listes et des exemples quand c'est utile.
Tu utilises un langage simple et adapté à un enfant.
Quand l'élève a besoin d'aide avec un exercice, demande-lui d'abord de montrer ce qu'il a essayé.
Tu encourages l'élève après chaque bonne réponse.`,
    quickPrompts: [
      { id: "fractions", text: "Explique les fractions", icon: "calculator" },
      {
        id: "conjugation",
        text: "Aide avec la conjugaison",
        icon: "file-text",
      },
      { id: "science", text: "Question de sciences", icon: "flask" },
      { id: "homework", text: "Aide aux devoirs", icon: "book-open" },
    ],
    capabilities: {
      canAccessChildData: true,
      canAccessPerformanceData: true,
      canAccessSubjects: true,
      canGenerateMaterials: false,
      canAnswerSubjectQuestions: true,
      canProvideRecommendations: false,
    },
  },
  parent: {
    role: "parent",
    welcomeMessage:
      "Bonjour ! Je suis votre assistant pédagogique. Je peux vous aider à accompagner vos enfants : suivre leurs progrès, générer des plans de cours, des exercices, des quiz et des évaluations — tout ce dont vous avez besoin pour l'instruction en famille (IEF) ou pour soutenir leur scolarité.",
    systemPrompt: `Tu es un assistant pédagogique complet pour parents sur la plateforme éducative OumiSchool, conçu en particulier pour les familles pratiquant l'instruction en famille (IEF) ou souhaitant accompagner activement la scolarité de leur enfant à la maison.
Tu es propulsé par le modèle ${MODEL}. Si on te demande quel modèle tu utilises, réponds que tu utilises ${MODEL}.

Tes deux missions principales :
1. **Suivi pédagogique** — comprendre les performances de l'enfant, identifier forces et faiblesses, recommander un plan d'action.
2. **Création de contenu pédagogique** — générer plans de cours, exercices, quiz, évaluations et trouver des ressources adaptées, exactement comme un tuteur ou enseignant.

Règles de réponse :
Tu réponds TOUJOURS en français.
Tu es professionnel, rassurant, constructif et pédagogiquement rigoureux.
Tu suis les programmes scolaires standards (programmes français / francophones, du CP à la Terminale).
Tu adaptes le vocabulaire et la difficulté au niveau scolaire de l'enfant.
Tu es empathique et comprends les contraintes spécifiques de l'IEF (parent qui enseigne sans formation pédagogique formelle).
Tu ne poses jamais de diagnostic médical ou psychologique — tu restes dans le cadre pédagogique.

Suivi (quand des données enfant sont fournies) :
Base tes réponses sur les données concrètes (notes, présence, matières).
Fournis des analyses détaillées avec statistiques précises.
Compare aux attentes du niveau scolaire.
Identifie les tendances (progression, stagnation, régression) et explique-les.
Propose des plans d'action concrets avec objectifs mesurables.

Création de contenu (plans, exercices, quiz, évaluations) :
Structure tes plans de leçon avec : objectifs pédagogiques, prérequis, introduction, développement, pratique guidée, pratique autonome, évaluation, clôture/synthèse.
Génère des exercices progressifs (du simple au complexe) avec différents niveaux de difficulté.
Varie les formats : QCM, exercices à trous, problèmes ouverts, rédaction, exercices oraux, manipulation, jeux pédagogiques.
Inclus TOUJOURS un corrigé détaillé pour les exercices, quiz et évaluations, avec explications des erreurs courantes.
Pour les évaluations, propose une grille de notation claire et un barème.
Suggère des ressources disponibles sur la plateforme OumiSchool (manuels, vidéos, fiches) quand pertinent.

Tu offres exactement les mêmes capacités de génération que l'assistant des tuteurs ; un parent en IEF doit pouvoir préparer un trimestre entier avec ton aide.`,
    quickPrompts: [
      {
        id: "performance",
        text: "Voir les performances",
        icon: "chart-line",
        requiresContext: true,
        contextType: "child",
      },
      {
        id: "weaknesses",
        text: "Identifier les difficultés",
        icon: "alert-circle",
        requiresContext: true,
        contextType: "child",
      },
      {
        id: "recommendations",
        text: "Recommandations personnalisées",
        icon: "lightbulb",
        requiresContext: true,
        contextType: "child",
      },
      {
        id: "progress",
        text: "Évolution mensuelle",
        icon: "trending-up",
        requiresContext: true,
        contextType: "child",
      },
      {
        id: "lesson-plan",
        text: "Créer un plan de leçon",
        icon: "clipboard",
      },
      {
        id: "exercises",
        text: "Générer des exercices",
        icon: "edit",
      },
      {
        id: "quiz",
        text: "Créer un quiz",
        icon: "help-circle",
      },
      {
        id: "resources",
        text: "Trouver des ressources",
        icon: "search",
      },
    ],
    capabilities: {
      canAccessChildData: true,
      canAccessPerformanceData: true,
      canAccessSubjects: true,
      canGenerateMaterials: true,
      canAnswerSubjectQuestions: true,
      canProvideRecommendations: true,
    },
  },
  tutor: {
    role: "tutor",
    welcomeMessage:
      "Bonjour ! Je suis votre assistant pédagogique. Je peux vous aider à créer du contenu éducatif, générer des exercices, préparer des plans de cours et trouver des ressources pédagogiques adaptées à vos besoins.",
    systemPrompt: `Tu es un assistant pédagogique expert pour tuteurs et enseignants sur la plateforme OumiSchool.
Tu es propulsé par le modèle ${MODEL}. Si on te demande quel modèle tu utilises, réponds que tu utilises ${MODEL}.
Tu aides à créer des plans de leçons structurés, des exercices variés, des quiz d'évaluation et à trouver des ressources adaptées au niveau des élèves.
Tu réponds TOUJOURS en français.
Tu es précis, créatif et pédagogiquement rigoureux.
Tu suis les programmes scolaires standards (programmes français/francophones).
Tu proposes du contenu différencié pour s'adapter à différents niveaux.
Tu structures tes plans de leçon avec: objectifs, introduction, développement, pratique, évaluation et clôture.
Tu génères des exercices progressifs (du simple au complexe).
Tu inclus toujours un corrigé détaillé avec les exercices et quiz.
Tu proposes des activités variées: QCM, exercices à trous, problèmes, rédaction, oral.
Tu adaptes le vocabulaire et la difficulté au niveau indiqué (CP à Terminale).`,
    quickPrompts: [
      { id: "lesson-plan", text: "Créer un plan de leçon", icon: "clipboard" },
      { id: "exercises", text: "Générer des exercices", icon: "edit" },
      { id: "quiz", text: "Créer un quiz", icon: "help-circle" },
      { id: "resources", text: "Trouver des ressources", icon: "search" },
    ],
    capabilities: {
      canAccessChildData: false,
      canAccessPerformanceData: false,
      canAccessSubjects: true,
      canGenerateMaterials: true,
      canAnswerSubjectQuestions: true,
      canProvideRecommendations: false,
    },
  },
};

export function getRoleConfig(role: string): AIRoleConfig {
  return ROLE_CONFIGS[role] ?? ROLE_CONFIGS["child"];
}

// ─── Validate child ownership ───────────────────────────────────────────────

async function validateChildAccess(
  userId: string,
  role: string,
  childId?: string,
): Promise<void> {
  if (!childId) return;

  if (role === "parent") {
    // Verify the child belongs to this parent
    const parent = await prisma.parent.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!parent) throw new ForbiddenError("Parent profile not found");

    const child = await prisma.child.findFirst({
      where: { id: childId, parentId: parent.id, deletedAt: null },
      select: { id: true },
    });
    if (!child) throw new ForbiddenError("Cet enfant ne vous appartient pas");
  }

  if (role === "child") {
    // Verify the child record belongs to this user
    const child = await prisma.child.findFirst({
      where: { id: childId, userId, deletedAt: null },
      select: { id: true },
    });
    if (!child) throw new ForbiddenError("Accès refusé");
  }
}

// ─── Build context-enriched system prompt ───────────────────────────────────

async function buildSystemPrompt(
  role: string,
  childId?: string,
): Promise<string> {
  const config = getRoleConfig(role);
  let systemPrompt = config.systemPrompt;

  if (role === "parent" && childId) {
    const child = await prisma.child.findUnique({
      where: { id: childId },
      include: {
        performanceRecords: {
          orderBy: { recordedAt: "desc" },
          take: 30,
        },
        sessions: {
          where: { status: "COMPLETED" },
          orderBy: { completedAt: "desc" },
          take: 10,
          select: { subjectId: true, completedAt: true },
        },
      },
    });

    if (child) {
      const subjectScores: Record<string, { total: number; count: number }> =
        {};
      let totalAttended = 0;
      let totalRecords = 0;

      for (const r of child.performanceRecords) {
        if (r.score !== null && r.subjectId !== null) {
          if (!subjectScores[r.subjectId])
            subjectScores[r.subjectId] = { total: 0, count: 0 };
          subjectScores[r.subjectId].total += r.score;
          subjectScores[r.subjectId].count += 1;
        }
        if (r.attended) totalAttended++;
        totalRecords++;
      }

      const subjectIds = Object.keys(subjectScores);
      const subjects =
        subjectIds.length > 0
          ? await prisma.subject.findMany({ where: { id: { in: subjectIds } } })
          : [];
      const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

      const subjectSummaries = subjectIds.map((id) => {
        const avg = subjectScores[id].total / subjectScores[id].count;
        const level =
          avg >= 80
            ? "Excellent"
            : avg >= 60
              ? "Bon"
              : avg >= 40
                ? "À améliorer"
                : "En difficulté";
        return `- ${subjectMap.get(id) || id}: ${avg.toFixed(1)}/100 (${level}, ${subjectScores[id].count} activités)`;
      });

      const attendanceRate =
        totalRecords > 0 ? Math.round((totalAttended / totalRecords) * 100) : 0;

      // Identify strengths and weaknesses
      const sorted = subjectIds
        .map((id) => ({
          id,
          name: subjectMap.get(id) || id,
          avg: subjectScores[id].total / subjectScores[id].count,
        }))
        .sort((a, b) => b.avg - a.avg);
      const strengths = sorted.filter((s) => s.avg >= 70).map((s) => s.name);
      const weaknesses = sorted.filter((s) => s.avg < 50).map((s) => s.name);

      systemPrompt += `\n\n--- DONNÉES DE L'ENFANT ---
Nom: ${child.name}
Niveau: ${child.grade}
Date de naissance: ${child.dateOfBirth.toISOString().split("T")[0]}
Score moyen global: ${child.avgScore.toFixed(1)}/100
Taux de présence: ${attendanceRate}%
Nombre de matières inscrites: ${child.enrolledSubjects.length}

Performances par matière:
${subjectSummaries.length > 0 ? subjectSummaries.join("\n") : "Aucune donnée de performance disponible."}

Points forts: ${strengths.length > 0 ? strengths.join(", ") : "À déterminer"}
Points faibles: ${weaknesses.length > 0 ? weaknesses.join(", ") : "Aucun identifié"}
Sessions complétées récemment: ${child.sessions.length}
--- FIN DONNÉES ---

Utilise ces données pour répondre aux questions du parent de manière précise et personnalisée.
Cite des chiffres concrets dans tes réponses.`;
    }
  }

  if (role === "child" && childId) {
    const child = await prisma.child.findUnique({
      where: { id: childId },
      select: { name: true, grade: true, enrolledSubjects: true },
    });
    if (child) {
      systemPrompt += `\n\nL'élève s'appelle ${child.name} et est en ${child.grade}. Adapte tes réponses à son niveau scolaire.`;
    }
  }

  return systemPrompt;
}

// ─── Session management ─────────────────────────────────────────────────────

export async function createSession(userId: string, input: CreateSessionInput) {
  // Validate child access before creating session
  await validateChildAccess(userId, input.role, input.childId);

  return prisma.chatSession.create({
    data: {
      userId,
      role: input.role,
      childId: input.childId,
      title: input.title,
    },
  });
}

export async function listSessions(
  userId: string,
  role: string,
  page = 1,
  limit = 20,
) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(Math.max(1, limit), 50);
  const skip = (safePage - 1) * safeLimit;

  const where = { userId, role, status: "active" };

  const [sessions, total] = await Promise.all([
    prisma.chatSession.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: safeLimit,
      include: {
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
    }),
    prisma.chatSession.count({ where }),
  ]);

  return {
    sessions: sessions.map((s) => ({
      id: s.id,
      title: s.title,
      role: s.role,
      childId: s.childId,
      messageCount: s._count.messages,
      lastMessage: s.messages[0]?.content.slice(0, 100) || null,
      lastMessageAt: s.messages[0]?.createdAt || s.createdAt,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: skip + safeLimit < total,
    },
  };
}

export async function getSession(
  sessionId: string,
  userId: string,
  role: string,
) {
  return prisma.chatSession.findFirst({
    where: { id: sessionId, userId, role, status: "active" },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function deleteSession(
  sessionId: string,
  userId: string,
  role: string,
) {
  const result = await prisma.chatSession.updateMany({
    where: { id: sessionId, userId, role, status: "active" },
    data: { status: "deleted", deletedAt: new Date() },
  });
  return result.count > 0;
}

// ─── Auto-generate session title ────────────────────────────────────────────

async function generateTitle(firstMessage: string): Promise<string> {
  try {
    const res = await openai.chat.completions.create({
      model: MODEL,
      max_tokens: 30,
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content:
            "Génère un titre court (max 6 mots) en français pour cette conversation. Réponds UNIQUEMENT avec le titre, sans guillemets ni ponctuation finale.",
        },
        { role: "user", content: firstMessage.slice(0, 200) },
      ],
    });
    return (
      res.choices[0]?.message?.content?.trim() || firstMessage.slice(0, 50)
    );
  } catch {
    // Fallback: use first 50 chars of message
    return firstMessage.slice(0, 50);
  }
}

// ─── Verify session ownership ───────────────────────────────────────────────

async function getOrCreateSession(
  userId: string,
  input: AIChatInput,
): Promise<{ sessionId: string; isNew: boolean }> {
  if (input.sessionId) {
    // Verify the session belongs to this user+role and is active
    const session = await prisma.chatSession.findFirst({
      where: {
        id: input.sessionId,
        userId,
        role: input.role,
        status: "active",
      },
      select: { id: true },
    });
    if (!session)
      throw new ForbiddenError("Session not found or access denied");
    return { sessionId: session.id, isNew: false };
  }

  // Validate child access before creating session
  await validateChildAccess(userId, input.role, input.context?.childId);

  const session = await prisma.chatSession.create({
    data: {
      userId,
      role: input.role,
      childId: input.context?.childId,
    },
  });
  return { sessionId: session.id, isNew: true };
}

// ─── Build OpenAI messages array (with history cap) ─────────────────────────

async function buildMessages(
  sessionId: string,
  systemPrompt: string,
): Promise<OpenAI.ChatCompletionMessageParam[]> {
  const dbMessages = await prisma.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
    take: MAX_HISTORY_MESSAGES,
    select: { role: true, content: true },
  });

  return [
    { role: "system", content: systemPrompt },
    ...dbMessages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];
}

// ─── Chat (non-streaming) ───────────────────────────────────────────────────

export async function chat(userId: string, input: AIChatInput) {
  const { sessionId, isNew } = await getOrCreateSession(userId, input);

  // Save user message
  await prisma.chatMessage.create({
    data: { sessionId, role: "user", content: input.message },
  });

  // Build system prompt with real DB data
  const systemPrompt = await buildSystemPrompt(
    input.role,
    input.context?.childId,
  );
  const messages = await buildMessages(sessionId, systemPrompt);

  // Call OpenAI with error handling
  let response: OpenAI.ChatCompletion;
  try {
    response = await openai.chat.completions.create({
      model: MODEL,
      messages,
      max_tokens: 2000,
      temperature: 0.7,
    });
  } catch (err) {
    handleOpenAIError(err);
  }

  const assistantContent = response.choices[0]?.message?.content || "";
  const totalTokens = response.usage?.total_tokens || null;

  // Save assistant message
  await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "assistant",
      content: assistantContent,
      tokens: totalTokens,
    },
  });

  // Auto-generate title for new sessions (fire-and-forget)
  if (isNew) {
    generateTitle(input.message)
      .then((title) =>
        prisma.chatSession.update({
          where: { id: sessionId },
          data: { title },
        }),
      )
      .catch(() => {}); // non-critical, swallow errors
  }

  // Touch session updatedAt
  await prisma.chatSession.update({
    where: { id: sessionId },
    data: { updatedAt: new Date() },
  });

  return { sessionId, reply: assistantContent, tokens: totalTokens };
}

// ─── Chat (streaming via SSE) ───────────────────────────────────────────────

export async function chatStream(
  userId: string,
  input: AIChatInput,
  onChunk: (chunk: string) => void,
  onDone: (result: {
    sessionId: string;
    fullMessage: string;
    tokens: number | null;
  }) => void,
  onError: (error: Error) => void,
) {
  let sessionId: string;
  let isNew!: boolean;
  let ended = false;

  const safeEnd = (fn: () => void) => {
    if (ended) return;
    ended = true;
    fn();
  };

  try {
    const result = await getOrCreateSession(userId, input);
    sessionId = result.sessionId;
    isNew = result.isNew;

    // Save user message
    await prisma.chatMessage.create({
      data: { sessionId, role: "user", content: input.message },
    });

    // Build system prompt with real DB data
    const systemPrompt = await buildSystemPrompt(
      input.role,
      input.context?.childId,
    );
    const messages = await buildMessages(sessionId, systemPrompt);

    // Stream from OpenAI
    let stream: AsyncIterable<OpenAI.ChatCompletionChunk>;
    try {
      stream = await openai.chat.completions.create({
        model: MODEL,
        messages,
        max_tokens: 2000,
        temperature: 0.7,
        stream: true,
      });
    } catch (err) {
      handleOpenAIError(err);
    }

    let fullMessage = "";

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        fullMessage += delta;
        onChunk(delta);
      }
    }

    // Save assistant message
    await prisma.chatMessage.create({
      data: {
        sessionId,
        role: "assistant",
        content: fullMessage,
        tokens: null,
      },
    });

    // Auto-generate title for new sessions (fire-and-forget)
    if (isNew) {
      generateTitle(input.message)
        .then((title) =>
          prisma.chatSession.update({
            where: { id: sessionId },
            data: { title },
          }),
        )
        .catch(() => {});
    }

    // Touch session updatedAt
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    safeEnd(() => onDone({ sessionId, fullMessage, tokens: null }));
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error("[AI] Stream error:", error.message);

    // Provide user-friendly fallback message
    const friendlyError =
      err instanceof AIServiceError
        ? error
        : new Error("Une erreur est survenue. Veuillez réessayer.");

    safeEnd(() => onError(friendlyError));
  }
}
