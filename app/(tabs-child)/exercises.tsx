import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  Modal,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Sparkles,
  Play,
  Calculator,
  FileText,
  Globe,
  Brain,
} from "lucide-react-native";
import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import {
  useGameResources,
  useTrackResourceDownload,
  useRecordResourceView,
} from "@/hooks/api/resources";
import { useOpenResourceExternally } from "@/hooks/useOpenResourceExternally";
import { colorForSubject } from "@/utils/subjectColor";
import Animated, {
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

// --- DONNÉES AVEC LES BONNES ROUTES ---
const GAMES = [
  {
    id: 1,
    subject: "Maths",
    title: "Jeu d'addition",
    description: "Additionne les nombres !",
    Icon: Calculator,
    color: "#0EA5E9",
    route: "/child/games/math-addition",
  },
  {
    id: 2,
    subject: "Français",
    title: "Conjugaison",
    description: "Conjugue les verbes",
    Icon: FileText,
    color: "#EC4899",
    route: "/child/games/french-conjugation",
  },
  {
    id: 3,
    subject: "Sciences",
    title: "Mémoire des planètes",
    description: "Trouve les paires !",
    Icon: Globe,
    color: "#22C55E",
    route: "/child/games/planets-memory",
  },
];

const LESSONS = [
  {
    id: 1,
    subject: "Maths",
    title: "Les fractions",
    description: "Apprends les fractions",
    Icon: Calculator,
    color: "#0EA5E9",
    route: "/child/lessons/math-fractions",
  },
  {
    id: 2,
    subject: "Français",
    title: "Les temps",
    description: "Présent, passé, futur",
    Icon: FileText,
    color: "#EC4899",
    route: "/child/lessons/french-tenses",
  },
  {
    id: 3,
    subject: "Sciences",
    title: "Le système solaire",
    description: "Découvre les planètes",
    Icon: Globe,
    color: "#22C55E",
    route: "/child/lessons/science-solar-system",
  },
];

const springConfig = { damping: 12, stiffness: 150 };

function BouncyCard({ children, onPress, delay, style }: any) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Animated.View
      entering={FadeInUp.delay(delay).springify().damping(14)}
      style={[style, animatedStyle]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => (scale.value = withSpring(0.96, springConfig))}
        onPressOut={() => (scale.value = withSpring(1, springConfig))}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function ChildExercisesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"games" | "lessons">("games");
  const [openError, setOpenError] = useState<string | null>(null);
  const { open: openResourceExternally } = useOpenResourceExternally();
  const trackDownload = useTrackResourceDownload();
  const recordView = useRecordResourceView();
  const { data: gameResources = [], isLoading: isLoadingGames } =
    useGameResources({ enabled: activeTab === "games" });

  const launchGameResource = async (resourceId: string) => {
    const result = await openResourceExternally(resourceId);
    if (result.success) {
      trackDownload.mutate(resourceId);
      recordView.mutate(resourceId);
    } else {
      setOpenError(result.error);
    }
  };

  // Navigation sécurisée pour éviter l'erreur pathname
  const handlePress = (route: string) => {
    if (router && route) {
      router.push(route as any);
    } else {
      Alert.alert(
        "Bientôt disponible",
        "Cet exercice est en cours de préparation !",
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.welcomeRow}>
            <Text style={styles.headerLabel}>APPRENDS</Text>
            <Sparkles
              size={14}
              color={COLORS.primary.DEFAULT}
              style={{ marginLeft: 6 }}
            />
          </View>
          <Text style={styles.userName} numberOfLines={1}>
            Mes activités
          </Text>
        </View>
      </View>

      {/* TABS */}
      <View style={styles.tabsContainer}>
        <Pressable
          onPress={() => setActiveTab("games")}
          accessibilityRole="button"
          accessibilityState={{ selected: activeTab === "games" }}
          accessibilityLabel="Onglet Mini-jeux"
          style={[styles.tab, activeTab === "games" && styles.tabActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "games" && styles.tabTextActive,
            ]}
          >
            Mini-jeux
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab("lessons")}
          accessibilityRole="button"
          accessibilityState={{ selected: activeTab === "lessons" }}
          accessibilityLabel="Onglet Leçons"
          style={[styles.tab, activeTab === "lessons" && styles.tabActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "lessons" && styles.tabTextActive,
            ]}
          >
            Leçons
          </Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.section}>
          {activeTab === "games" ? (
            <>
              <Text
                style={[styles.sectionLabel, { color: colors.textSecondary }]}
              >
                Jeux intégrés
              </Text>
              {GAMES.map((item, index) => (
                <BouncyCard
                  key={item.id}
                  delay={100 + index * 100}
                  style={styles.exerciseCard}
                  onPress={() => handlePress(item.route)}
                >
                  <View style={styles.exerciseContent}>
                    <View
                      style={[
                        styles.exerciseIcon,
                        { backgroundColor: item.color + "15" },
                      ]}
                    >
                      <item.Icon size={26} color={item.color} />
                    </View>
                    <View style={styles.exerciseInfo}>
                      <Text
                        style={[styles.exerciseSubject, { color: item.color }]}
                      >
                        {item.subject.toUpperCase()}
                      </Text>
                      <Text style={styles.exerciseTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text
                        style={styles.exerciseDescription}
                        numberOfLines={1}
                      >
                        {item.description}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.playCircle,
                        { backgroundColor: item.color },
                      ]}
                    >
                      <Play size={12} color="white" fill="white" />
                    </View>
                  </View>
                </BouncyCard>
              ))}

              <Text
                style={[
                  styles.sectionLabel,
                  { color: colors.textSecondary, marginTop: 8 },
                ]}
              >
                Jeux interactifs
              </Text>
              {isLoadingGames ? (
                <ActivityIndicator
                  size="small"
                  color={colors.accent}
                  style={{ marginVertical: 12 }}
                />
              ) : gameResources.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>
                    Aucun jeu interactif pour le moment.
                  </Text>
                </View>
              ) : (
                gameResources.map((resource, index) => {
                  const color = colorForSubject(resource.subject);
                  return (
                    <BouncyCard
                      key={resource.id}
                      delay={400 + index * 100}
                      style={styles.exerciseCard}
                      onPress={() => launchGameResource(resource.id)}
                    >
                      <View style={styles.exerciseContent}>
                        <View
                          style={[
                            styles.exerciseIcon,
                            { backgroundColor: color + "15" },
                          ]}
                        >
                          <Globe size={26} color={color} />
                        </View>
                        <View style={styles.exerciseInfo}>
                          <Text style={[styles.exerciseSubject, { color }]}>
                            {resource.subject.toUpperCase()}
                          </Text>
                          <Text style={styles.exerciseTitle} numberOfLines={1}>
                            {resource.title}
                          </Text>
                          {resource.description ? (
                            <Text
                              style={styles.exerciseDescription}
                              numberOfLines={1}
                            >
                              {resource.description}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.playCircle,
                            { backgroundColor: color },
                          ]}
                        >
                          <Play size={12} color="white" fill="white" />
                        </View>
                      </View>
                    </BouncyCard>
                  );
                })
              )}
            </>
          ) : (
            LESSONS.map((item, index) => (
              <BouncyCard
                key={item.id}
                delay={100 + index * 100}
                style={styles.exerciseCard}
                onPress={() => handlePress(item.route)}
              >
                <View style={styles.exerciseContent}>
                  <View
                    style={[
                      styles.exerciseIcon,
                      { backgroundColor: item.color + "15" },
                    ]}
                  >
                    <item.Icon size={26} color={item.color} />
                  </View>
                  <View style={styles.exerciseInfo}>
                    <Text
                      style={[styles.exerciseSubject, { color: item.color }]}
                    >
                      {item.subject.toUpperCase()}
                    </Text>
                    <Text style={styles.exerciseTitle}>{item.title}</Text>
                    <Text style={styles.exerciseDescription} numberOfLines={1}>
                      {item.description}
                    </Text>
                  </View>
                  <View
                    style={[styles.playCircle, { backgroundColor: item.color }]}
                  >
                    <Play size={12} color="white" fill="white" />
                  </View>
                </View>
              </BouncyCard>
            ))
          )}
        </View>

        {/* PETIT RAPPEL IA EN BAS */}
        <View style={styles.aiHint}>
          <Brain size={18} color={colors.accent} />
          <Text style={styles.aiHintText}>
            Besoin d&apos;aide pour un exercice ? Demande à Oumi !
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={!!openError}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenError(null)}
      >
        <Pressable
          style={styles.errorModalOverlay}
          onPress={() => setOpenError(null)}
        >
          <Pressable
            style={styles.errorModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.errorModalTitle}>Ouverture impossible</Text>
            <Text style={styles.errorModalMessage}>{openError}</Text>
            <TouchableOpacity
              style={styles.errorModalBtn}
              onPress={() => setOpenError(null)}
              accessibilityRole="button"
              accessibilityLabel="Fermer"
            >
              <Text style={styles.errorModalBtnText}>OK</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },

    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 20,
    },
    headerLeft: {
      flex: 1,
      flexShrink: 1,
      marginRight: 12,
    },
    welcomeRow: { flexDirection: "row", alignItems: "center" },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.accent,
      letterSpacing: 1.5,
      fontWeight: "800",
    },
    userName: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginTop: 2,
    },

    // Tabs
    tabsContainer: {
      flexDirection: "row",
      backgroundColor: colors.border,
      marginHorizontal: 24,
      borderRadius: 16,
      padding: 4,
      marginBottom: 24,
    },
    tab: {
      flex: 1,
      paddingVertical: 10,
      alignItems: "center",
      borderRadius: 12,
    },
    tabActive: {
      backgroundColor: colors.surface,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    tabText: {
      fontFamily: FONTS.fredoka,
      fontSize: 14,
      color: colors.textSecondary,
    },
    tabTextActive: { color: colors.textPrimary, fontWeight: "700" },

    scrollContent: { paddingBottom: 100 },
    section: { paddingHorizontal: 24 },

    // Cartes
    exerciseCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    exerciseContent: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      gap: 14,
    },
    exerciseIcon: {
      width: 56,
      height: 56,
      borderRadius: 18,
      justifyContent: "center",
      alignItems: "center",
    },
    exerciseInfo: { flex: 1, minWidth: 0 },
    exerciseSubject: {
      fontFamily: FONTS.secondary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.6,
      marginBottom: 2,
    },
    exerciseTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 17,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    exerciseDescription: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    playCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      justifyContent: "center",
      alignItems: "center",
    },
    emptyState: {
      paddingVertical: 24,
      paddingHorizontal: 16,
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
    },
    emptyText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },

    aiHint: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 10,
      paddingHorizontal: 40,
    },
    aiHintText: {
      fontSize: 12,
      color: colors.textSecondary,
      textAlign: "center",
      fontStyle: "italic",
    },
    sectionLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.8,
      marginBottom: 10,
      marginTop: 4,
    },
    errorModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    errorModalContent: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      alignItems: "center",
    },
    errorModalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    errorModalMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: 20,
      lineHeight: 20,
    },
    errorModalBtn: {
      paddingVertical: 12,
      paddingHorizontal: 32,
      backgroundColor: colors.accent,
      borderRadius: 20,
    },
    errorModalBtnText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "600",
    },
  });
