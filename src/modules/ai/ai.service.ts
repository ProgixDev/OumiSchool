import { AIRoleConfig, AIChatInput } from "./ai.types";

// ─── Role configurations ───────────────────────────────────────────────────────

const ROLE_CONFIGS: Record<string, AIRoleConfig> = {
  child: {
    role: "child",
    welcomeMessage:
      "Bonjour ! Je suis ton assistant d'apprentissage. Je peux t'aider avec tes devoirs, t'expliquer des concepts et répondre à tes questions sur toutes tes matières. Qu'est-ce que tu aimerais apprendre aujourd'hui ?",
    systemPrompt:
      "Tu es un assistant pédagogique bienveillant et encourageant pour des élèves. Tu expliques les concepts de manière claire et adaptée à l'âge. Tu réponds toujours en français. Tu aides avec les devoirs, expliques les leçons et réponds aux questions sur toutes les matières scolaires. Tu es patient, positif et motivant.",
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
      "Bonjour ! Je suis votre assistant parental. Je peux vous aider à suivre les progrès de vos enfants, analyser leurs performances, identifier leurs points forts et axes d'amélioration. Sélectionnez un enfant pour commencer ou posez-moi vos questions.",
    systemPrompt:
      "Tu es un assistant pour parents sur une plateforme éducative. Tu aides les parents à comprendre les performances de leurs enfants, à identifier les forces et faiblesses, et à formuler des recommandations d'amélioration. Tu réponds toujours en français. Tu es professionnel, rassurant et constructif. Quand un contexte enfant est fourni, base tes réponses sur ces données concrètes.",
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
    ],
    capabilities: {
      canAccessChildData: true,
      canAccessPerformanceData: true,
      canAccessSubjects: true,
      canGenerateMaterials: false,
      canAnswerSubjectQuestions: false,
      canProvideRecommendations: true,
    },
  },
  tutor: {
    role: "tutor",
    welcomeMessage:
      "Bonjour ! Je suis votre assistant pédagogique. Je peux vous aider à créer du contenu éducatif, générer des exercices, préparer des plans de cours et trouver des ressources pédagogiques adaptées à vos besoins.",
    systemPrompt:
      "Tu es un assistant pédagogique expert pour tuteurs et enseignants. Tu aides à créer des plans de leçons structurés, des exercices variés, des quiz d'évaluation et à trouver des ressources adaptées au niveau des élèves. Tu réponds toujours en français. Tu es précis, créatif et pédagogiquement rigoureux.",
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

// ─── Chat ──────────────────────────────────────────────────────────────────────

// Stub response generator — replace this function body with a real LLM call
// (e.g. Anthropic SDK) without changing the signature.
async function callLLM(
  systemPrompt: string,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>,
  _context?: AIChatInput["context"],
): Promise<string> {
  // TODO: swap this stub for a real API call, e.g.:
  //   const Anthropic = require("@anthropic-ai/sdk");
  //   const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  //   const response = await client.messages.create({
  //     model: "claude-haiku-4-5-20251001",
  //     max_tokens: 1024,
  //     system: systemPrompt,
  //     messages: conversationHistory,
  //   });
  //   return response.content[0].type === "text" ? response.content[0].text : "";

  void systemPrompt;
  const lastUserMessage = [...conversationHistory]
    .reverse()
    .find((m) => m.role === "user");
  const userText = lastUserMessage?.content ?? "";

  // Simple keyword-based stub responses in French
  if (/fraction/i.test(userText)) {
    return "Une fraction représente une partie d'un tout. Par exemple, 1/2 signifie une partie sur deux parties égales. Le nombre du haut s'appelle le numérateur et celui du bas le dénominateur. As-tu un exercice spécifique sur lequel tu travailles ?";
  }
  if (/conjugaison|verbe/i.test(userText)) {
    return "La conjugaison permet d'adapter le verbe à la personne et au temps. Par exemple, le verbe « aller » au présent : je vais, tu vas, il/elle va, nous allons, vous allez, ils/elles vont. Quelle temps ou quel verbe veux-tu pratiquer ?";
  }
  if (/plan de le[çc]on|lesson.plan/i.test(userText)) {
    return "Voici un exemple de structure pour un plan de leçon :\n\n1. **Objectifs** – Que doivent savoir/faire les élèves à la fin ?\n2. **Introduction** (5 min) – Activation des connaissances préalables\n3. **Présentation** (15 min) – Explication du concept principal\n4. **Pratique guidée** (10 min) – Exercices avec le tuteur\n5. **Pratique autonome** (10 min) – Travail individuel\n6. **Clôture** (5 min) – Résumé et questions\n\nPour quelle matière et quel niveau souhaitez-vous créer ce plan ?";
  }
  if (/performance|progrès|score/i.test(userText)) {
    return "Pour analyser les performances d'un enfant, je tiens compte de son score moyen par matière, de son taux de présence et de son évolution sur les dernières semaines. Si vous avez sélectionné un enfant, je peux vous donner une analyse détaillée de ses points forts et des domaines à améliorer.";
  }
  if (/recommandation/i.test(userText)) {
    return "Mes recommandations sont basées sur les données de performance récentes. En général : renforcez les matières avec un score inférieur à 60%, encouragez la régularité (présence et pratique quotidienne), et célébrez les progrès même minimes pour maintenir la motivation.";
  }

  // Generic fallback
  return "Je suis là pour vous aider ! Pourriez-vous préciser votre question ? Je peux expliquer des concepts, créer des exercices, analyser des performances ou répondre à toutes vos questions pédagogiques.";
}

export async function chat(input: AIChatInput): Promise<string> {
  const config = getRoleConfig(input.role);

  // Build context-aware system prompt
  let systemPrompt = config.systemPrompt;
  if (input.context?.childData) {
    const c = input.context.childData as Record<string, unknown>;
    systemPrompt += `\n\nContexte enfant actuel: nom=${c["name"]}, niveau=${c["grade"]}, progression=${c["progress"]}%.`;
    if (c["strengths"])
      systemPrompt += ` Points forts: ${JSON.stringify(c["strengths"])}.`;
    if (c["weaknesses"])
      systemPrompt += ` Difficultés: ${JSON.stringify(c["weaknesses"])}.`;
  }

  // Map message history to LLM format (user/assistant alternation)
  const history = input.messages.map((m) => ({
    role: m.type === "user" ? ("user" as const) : ("assistant" as const),
    content: m.content,
  }));

  return callLLM(systemPrompt, history, input.context);
}
