import { UserRole } from "@/store/slices/authSlice";
import { RoleBasedPrompts } from "@/types";

export const getRoleBasedConfig = (role: UserRole): RoleBasedPrompts => {
  switch (role) {
    case "child":
      return getChildConfig();
    case "parent":
      return getParentConfig();
    case "tutor":
      return getTutorConfig();
    default:
      return getChildConfig();
  }
};

const getChildConfig = (): RoleBasedPrompts => ({
  welcomeMessage: "",
  quickPrompts: [
    {
      id: "fractions",
      text: "Explique les fractions",
      icon: "calculator",
      template: "Explique les fractions de ",
      placeholder: "niveaux, exemples...",
    },
    {
      id: "conjugation",
      text: "Aide avec la conjugaison",
      icon: "file-text",
      template: "Aide avec la conjugaison de ",
      placeholder: "verbe, temps...",
    },
    {
      id: "science",
      text: "Question de sciences",
      icon: "flask",
      template: "Question de sciences sur ",
      placeholder: "un sujet...",
    },
    {
      id: "homework",
      text: "Aide aux devoirs",
      icon: "book-open",
      template: "Aide aux devoirs en ",
      placeholder: "matière, exercice...",
    },
  ],
  capabilities: {
    canAccessChildData: true,
    canAccessPerformanceData: true,
    canAccessSubjects: true,
    canGenerateMaterials: false,
    canAnswerSubjectQuestions: true,
    canProvideRecommendations: false,
  },
  contextAwareResponses: true,
});

const getParentConfig = (): RoleBasedPrompts => ({
  welcomeMessage: "",
  quickPrompts: [
    {
      id: "performance",
      text: "Voir les performances",
      icon: "chart-line",
      requiresContext: true,
      contextType: "child",
      template: "Voir les performances de {childName} en ",
      placeholder: "mathématiques, français...",
    },
    {
      id: "weaknesses",
      text: "Identifier les difficultés",
      icon: "alert-circle",
      requiresContext: true,
      contextType: "child",
      template: "Identifier les difficultés de {childName} en ",
      placeholder: "mathématiques, français...",
    },
    {
      id: "recommendations",
      text: "Recommandations personnalisées",
      icon: "lightbulb",
      requiresContext: true,
      contextType: "child",
      template: "Recommandations pour {childName} en ",
      placeholder: "mathématiques, français...",
    },
    {
      id: "progress",
      text: "Évolution mensuelle",
      icon: "trending-up",
      requiresContext: true,
      contextType: "child",
      template: "Évolution mensuelle de {childName} en ",
      placeholder: "mathématiques, français...",
    },
    {
      id: "lesson-plan",
      text: "Créer un plan de leçon",
      icon: "clipboard",
      template: "Créer un plan de leçon pour ",
      placeholder: "un sujet...",
    },
    {
      id: "exercises",
      text: "Générer des exercices",
      icon: "edit",
      template: "Générer des exercices sur ",
      placeholder: "un thème...",
    },
    {
      id: "quiz",
      text: "Créer un quiz",
      icon: "help-circle",
      template: "Créer un quiz sur ",
      placeholder: "un sujet...",
    },
    {
      id: "resources",
      text: "Trouver des ressources",
      icon: "search",
      template: "Trouver des ressources pour ",
      placeholder: "un thème...",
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
  contextAwareResponses: true,
});

const getTutorConfig = (): RoleBasedPrompts => ({
  welcomeMessage: "",
  quickPrompts: [
    {
      id: "lesson-plan",
      text: "Créer un plan de leçon",
      icon: "clipboard",
      template: "Créer un plan de leçon pour ",
      placeholder: "un sujet...",
    },
    {
      id: "exercises",
      text: "Générer des exercices",
      icon: "edit",
      template: "Générer des exercices sur ",
      placeholder: "un thème...",
    },
    {
      id: "quiz",
      text: "Créer un quiz",
      icon: "help-circle",
      template: "Créer un quiz sur ",
      placeholder: "un sujet...",
    },
    {
      id: "resources",
      text: "Trouver des ressources",
      icon: "search",
      template: "Trouver des ressources pour ",
      placeholder: "un thème...",
    },
  ],
  capabilities: {
    canAccessChildData: false,
    canAccessPerformanceData: false,
    canAccessSubjects: true,
    canGenerateMaterials: true,
    canAnswerSubjectQuestions: true,
    canProvideRecommendations: false,
  },
  contextAwareResponses: true,
});

export const getIconForPrompt = (iconName: string) => {
  const iconMap: Record<string, string> = {
    calculator: "Calculator",
    "file-text": "FileText",
    flask: "Beaker",
    "book-open": "BookOpen",
    "chart-line": "TrendingUp",
    "alert-circle": "AlertCircle",
    lightbulb: "Lightbulb",
    "trending-up": "TrendingUp",
    clipboard: "Clipboard",
    edit: "Edit",
    "help-circle": "HelpCircle",
    search: "Search",
  };
  return iconMap[iconName] || "Sparkles";
};
