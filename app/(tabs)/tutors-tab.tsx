import { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  Star,
  ChevronRight,
  Sparkles,
  Users,
  Filter,
  TrendingUp,
  Euro,
  X,
  CreditCard,
  Calendar,
  Clock3,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";

import { THEME } from "@/config/theme";
import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { useTutors } from "@/hooks/api/tutors";
import type { TutorListItem } from "@/hooks/api/tutors/api";
import { useChildren } from "@/hooks/api/parent";
import { useSessions } from "@/hooks/api/sessions";
import type { Session } from "@/hooks/api/sessions/api";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { FeedbackModal } from "@/components/ui";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import SubscriptionRequiredModal from "@/components/SubscriptionRequiredModal";

interface Subject {
  id: string;
  name: string;
  color: string;
}

interface Tutor {
  id: string;
  name: string;
  subjects: Subject[];
  rating: number;
  reviewsCount: number;
  bio: string;
  avatar?: string;
  hourlyRate: number;
  experience: string;
  inPersonAvailable?: boolean;
  inPersonRate?: number;
}

const SUBJECT_META: Record<string, { name: string; color: string }> = {
  math: { name: "Maths", color: "#3B82F6" },
  mathematics: { name: "Maths", color: "#3B82F6" },
  french: { name: "Français", color: "#EF4444" },
  fr: { name: "Français", color: "#EF4444" },
  science: { name: "Sciences", color: "#10B981" },
  english: { name: "Anglais", color: "#6366F1" },
  history: { name: "Histoire", color: "#F59E0B" },
};

const FALLBACK_SUBJECT: Subject = {
  id: "general",
  name: "General",
  color: "#6366F1",
};

const CHILD_COLORS = [
  "#3B82F6",
  "#EC4899",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EF4444",
  "#14B8A6",
  "#F97316",
];

function subjectFromId(id: string): Subject {
  const key = id.toLowerCase();
  const mapped = SUBJECT_META[key];
  return {
    id,
    name: mapped?.name ?? id.charAt(0).toUpperCase() + id.slice(1),
    color: mapped?.color ?? "#6366F1",
  };
}

function adaptTutor(item: TutorListItem): Tutor {
  const name = `${item.firstName ?? ""} ${item.lastName ?? ""}`.trim();
  return {
    id: item.id,
    name: name || item.user.email.split("@")[0],
    subjects: Array.isArray(item.subjects)
      ? item.subjects.map(subjectFromId)
      : [],
    rating: item.rating ?? 0,
    reviewsCount: item.reviewsCount ?? 0,
    bio: item.bio ?? "Aucune biographie disponible.",
    hourlyRate: item.hourlyRate ?? 0,
    experience: item.experience ?? "Pas d'expérience renseignée",
    inPersonAvailable: !!item.location,
  };
}

function getPrimarySubject(tutor: Tutor): Subject {
  return tutor.subjects[0] ?? FALLBACK_SUBJECT;
}

export default function TutorsTab() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const {
    data: tutorsData = [],
    isLoading: isTutorsLoading,
    isError: isTutorsError,
    refetch: refetchTutors,
  } = useTutors();
  const { data: childrenFromApi = [] } = useChildren();
  const { data: allSessions = [] } = useSessions();
  const { hasActiveSubscription, isLoading } = useSubscriptionStatus();

  const pendingPaymentSessions = allSessions.filter(
    (s: Session) => s.status === "ACCEPTED",
  );
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
    primaryLabel?: string;
    onPrimaryPress?: () => void;
  } | null>(null);

  const closeFeedback = () => setFeedback(null);
  const [browseMode, setBrowseMode] = useState<"recommended" | "tutor">(
    "recommended",
  );
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [sortByRating, setSortByRating] = useState(true);
  const [selectedChild, setSelectedChild] = useState<string>("all");
  const children = childrenFromApi.map((child, index) => ({
    id: child.id,
    name: child.name,
    color: CHILD_COLORS[index % CHILD_COLORS.length],
  }));
  const tutors = tutorsData.map(adaptTutor);
  const subjects: Subject[] = Array.from(
    new Map(
      tutors
        .flatMap((tutor) => tutor.subjects)
        .map((subject) => [subject.id, subject]),
    ).values(),
  );

  const filteredTutors = tutors
    .filter((tutor) => {
      const matchesSubject =
        selectedSubject === "all" ||
        tutor.subjects.some((subj) => subj.id === selectedSubject);
      return matchesSubject;
    })
    .sort((a, b) =>
      sortByRating ? b.rating - a.rating : a.hourlyRate - b.hourlyRate,
    );
  const recommendedTutors = [...filteredTutors]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
  const averageRating =
    tutors.length > 0
      ? tutors.reduce((sum, tutor) => sum + tutor.rating, 0) / tutors.length
      : 0;
  const pendingTotalAmount = pendingPaymentSessions.reduce(
    (sum, session) => sum + (session.price ?? 0),
    0,
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header simple */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>TUTEURS</Text>
          <Text style={styles.headerTitle}>Accompagnement</Text>
        </View>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>{tutors.length}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
      >
        {isTutorsLoading ? (
          <View style={styles.centeredState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.centeredStateText}>
              Chargement des tuteurs...
            </Text>
          </View>
        ) : isTutorsError ? (
          <View style={styles.centeredState}>
            <Text style={styles.centeredStateText}>
              Impossible de charger les tuteurs.
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => refetchTutors()}
            >
              <Text style={styles.retryButtonText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Carte statistiques simple */}
            <View style={styles.statsCard}>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{tutors.length}</Text>
                  <Text style={styles.statLabel}>Tuteurs</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>
                    {averageRating.toFixed(1)}
                  </Text>
                  <Text style={styles.statLabel}>Note moyenne</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{subjects.length}</Text>
                  <Text style={styles.statLabel}>Matières</Text>
                </View>
              </View>
            </View>

            {/* Sessions Pending Payment */}
            {pendingPaymentSessions.length > 0 && (
              <View style={styles.pendingSection}>
                <View style={styles.pendingSectionHeader}>
                  <View style={styles.pendingSectionHeaderMain}>
                    <View style={styles.pendingSectionTitleRow}>
                      <CreditCard size={16} color="#8B5CF6" />
                      <Text style={styles.pendingSectionTitle}>
                        Paiements en attente
                      </Text>
                    </View>
                    <Text style={styles.pendingSectionSubtitle}>
                      {pendingTotalAmount.toFixed(0)}€ a regler
                    </Text>
                  </View>
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeText}>
                      {pendingPaymentSessions.length}
                    </Text>
                  </View>
                </View>
                <Text style={styles.pendingHint}>
                  Les sessions acceptees doivent etre reglees avant le cours.
                </Text>
                {pendingPaymentSessions.map((session: Session) => {
                  const start = new Date(session.startTime);
                  const end = new Date(session.endTime);
                  const durationMinutes = Math.max(
                    0,
                    Math.round((end.getTime() - start.getTime()) / 60000),
                  );
                  const hours = Math.floor(durationMinutes / 60);
                  const minutes = durationMinutes % 60;
                  const durationLabel =
                    hours > 0
                      ? `${hours}h${minutes > 0 ? `${minutes.toString().padStart(2, "0")}` : ""}`
                      : `${minutes} min`;
                  const tutorName = session.tutor?.user
                    ? `${session.tutor.user.firstName ?? ""} ${session.tutor.user.lastName ?? ""}`.trim()
                    : "Tuteur";
                  const childLabel = session.child?.name ?? "Eleve";
                  const subjectLabel = session.subject?.name ?? "Matiere";
                  const sessionModeLabel =
                    session.mode === "online" ? "En ligne" : "Presentiel";
                  const dateLabel = start.toLocaleDateString("fr-FR", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  });
                  const timeLabel = start.toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <TouchableOpacity
                      key={session.id}
                      style={styles.pendingCard}
                      activeOpacity={0.8}
                      onPress={() => router.push(`/sessions/${session.id}`)}
                    >
                      <View style={styles.pendingCardHeader}>
                        <View style={styles.pendingCardLeft}>
                          <View style={styles.pendingAvatar}>
                            <Text style={styles.pendingAvatarText}>
                              {tutorName.charAt(0)}
                            </Text>
                          </View>
                          <View style={styles.pendingInfo}>
                            <Text
                              style={styles.pendingTutorName}
                              numberOfLines={1}
                            >
                              {tutorName}
                            </Text>
                            <Text style={styles.pendingSubjectText}>
                              {subjectLabel} - {childLabel}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.pendingAmountBadge}>
                          <Text style={styles.pendingAmountText}>
                            {session.price.toFixed(0)}€
                          </Text>
                        </View>
                      </View>

                      <View style={styles.pendingMetaRow}>
                        <View style={styles.pendingMetaItem}>
                          <Calendar size={12} color={colors.textMuted} />
                          <Text style={styles.pendingMetaText}>
                            {dateLabel} a {timeLabel}
                          </Text>
                        </View>
                        <View style={styles.pendingMetaItem}>
                          <Clock3 size={12} color={colors.textMuted} />
                          <Text style={styles.pendingMetaText}>
                            {durationLabel}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.pendingBottomRow}>
                        <View style={styles.pendingModeChip}>
                          <Text style={styles.pendingModeChipText}>
                            {sessionModeLabel}
                          </Text>
                        </View>
                        <View style={styles.pendingPayBtn}>
                          <Text style={styles.pendingPayBtnText}>Regler</Text>
                          <ChevronRight size={14} color="#fff" />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Mode Toggle */}
            <View style={styles.modeToggleContainer}>
              <View style={styles.modeToggle}>
                <HapticPressable
                  style={[
                    styles.modeButton,
                    browseMode === "recommended" && styles.modeButtonActive,
                  ]}
                  onPress={() => {
                    setBrowseMode("recommended");
                    Haptics.selectionAsync();
                  }}
                  hapticType="selection"
                  scale={0.95}
                >
                  <Sparkles
                    size={16}
                    color={
                      browseMode === "recommended"
                        ? "white"
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.modeButtonText,
                      browseMode === "recommended" &&
                        styles.modeButtonTextActive,
                    ]}
                  >
                    Recommandés
                  </Text>
                </HapticPressable>
                <HapticPressable
                  style={[
                    styles.modeButton,
                    browseMode === "tutor" && styles.modeButtonActive,
                  ]}
                  onPress={() => {
                    setBrowseMode("tutor");
                    Haptics.selectionAsync();
                  }}
                  hapticType="selection"
                  scale={0.95}
                >
                  <Users
                    size={16}
                    color={
                      browseMode === "tutor" ? "white" : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.modeButtonText,
                      browseMode === "tutor" && styles.modeButtonTextActive,
                    ]}
                  >
                    Tous
                  </Text>
                </HapticPressable>
              </View>
            </View>

            {browseMode === "tutor" ? (
              <>
                {/* Filtres */}
                <View style={styles.filtersSection}>
                  <View style={styles.filterHeader}>
                    <Filter size={16} color={colors.textPrimary} />
                    <Text style={styles.filterTitle}>Filtrer par matière</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.subjectsContainer}
                  >
                    <HapticPressable
                      style={[
                        styles.subjectChip,
                        selectedSubject === "all" && styles.subjectChipActive,
                      ]}
                      onPress={() => {
                        setSelectedSubject("all");
                        Haptics.selectionAsync();
                      }}
                      hapticType="selection"
                      scale={0.95}
                    >
                      <Text
                        style={[
                          styles.subjectChipText,
                          selectedSubject === "all" &&
                            styles.subjectChipTextActive,
                        ]}
                      >
                        Tout
                      </Text>
                    </HapticPressable>
                    {subjects.map((subject) => (
                      <HapticPressable
                        key={subject.id}
                        style={[
                          styles.subjectChip,
                          selectedSubject === subject.id && {
                            backgroundColor: subject.color + "15",
                            borderColor: subject.color,
                          },
                        ]}
                        onPress={() => {
                          setSelectedSubject(subject.id);
                          Haptics.selectionAsync();
                        }}
                        hapticType="selection"
                        scale={0.95}
                      >
                        <Text
                          style={[
                            styles.subjectChipText,
                            selectedSubject === subject.id && {
                              color: subject.color,
                            },
                          ]}
                        >
                          {subject.name}
                        </Text>
                      </HapticPressable>
                    ))}
                  </ScrollView>
                </View>

                {/* Tri */}
                <View style={styles.sortSection}>
                  <View style={styles.sortHeader}>
                    <TrendingUp size={16} color={colors.textPrimary} />
                    <Text style={styles.sortTitle}>Trier par</Text>
                  </View>
                  <View style={styles.sortButtons}>
                    <TouchableOpacity
                      style={[
                        styles.sortButton,
                        sortByRating && styles.sortButtonActive,
                      ]}
                      onPress={() => setSortByRating(true)}
                    >
                      <Star
                        size={14}
                        color={sortByRating ? "white" : colors.textSecondary}
                        fill={sortByRating ? "white" : "none"}
                      />
                      <Text
                        style={[
                          styles.sortButtonText,
                          sortByRating && styles.sortButtonTextActive,
                        ]}
                      >
                        Note
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.sortButton,
                        !sortByRating && styles.sortButtonActive,
                      ]}
                      onPress={() => setSortByRating(false)}
                    >
                      <Euro
                        size={14}
                        color={!sortByRating ? "white" : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.sortButtonText,
                          !sortByRating && styles.sortButtonTextActive,
                        ]}
                      >
                        Prix
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Liste des tuteurs */}
                <View style={styles.tutorsList}>
                  <Text style={styles.tutorsCount}>
                    {filteredTutors.length} tuteur
                    {filteredTutors.length > 1 ? "s" : ""}
                  </Text>
                  {filteredTutors.map((tutor) => {
                    const primarySubject = getPrimarySubject(tutor);
                    const tutorInitial =
                      tutor.name.trim().charAt(0).toUpperCase() || "T";
                    return (
                      <HapticPressable
                        key={tutor.id}
                        style={styles.tutorCard}
                        onPress={() => {
                          if (isLoading) return;
                          if (!hasActiveSubscription) {
                            setShowSubscriptionModal(true);
                            return;
                          }
                          router.push(`/tutor/${tutor.id}`);
                        }}
                        hapticType="light"
                        scale={0.98}
                      >
                        <View style={styles.tutorHeader}>
                          <View
                            style={[
                              styles.tutorAvatar,
                              { backgroundColor: primarySubject.color + "20" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.tutorAvatarText,
                                { color: primarySubject.color },
                              ]}
                            >
                              {tutorInitial}
                            </Text>
                          </View>
                          <View style={styles.tutorInfo}>
                            <Text style={styles.tutorName}>{tutor.name}</Text>
                            <Text style={styles.tutorSubline}>
                              Specialite principale: {primarySubject.name}
                            </Text>
                            <View style={styles.tutorRating}>
                              <Star size={12} color="#F59E0B" fill="#F59E0B" />
                              <Text style={styles.ratingText}>
                                {tutor.rating}
                              </Text>
                              <Text style={styles.reviewsText}>
                                ({tutor.reviewsCount})
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.tutorSubjects}>
                          {tutor.subjects.slice(0, 3).map((subject) => (
                            <View
                              key={subject.id}
                              style={[
                                styles.subjectBadge,
                                { backgroundColor: subject.color + "15" },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.subjectBadgeText,
                                  { color: subject.color },
                                ]}
                              >
                                {subject.name}
                              </Text>
                            </View>
                          ))}
                          {tutor.subjects.length > 3 && (
                            <View style={styles.subjectBadgeMore}>
                              <Text style={styles.subjectBadgeMoreText}>
                                +{tutor.subjects.length - 3}
                              </Text>
                            </View>
                          )}
                        </View>

                        <Text style={styles.tutorBio} numberOfLines={2}>
                          {tutor.bio}
                        </Text>

                        <Text style={styles.tutorExperienceInline}>
                          Experience: {tutor.experience}
                        </Text>

                        <View style={styles.tutorFooter}>
                          <View style={styles.priceContainer}>
                            <Text style={styles.priceLabel}>En ligne</Text>
                            <Text style={styles.priceValue}>
                              {tutor.hourlyRate}€/h
                            </Text>
                          </View>
                          {tutor.inPersonAvailable && (
                            <>
                              <View style={styles.priceDivider} />
                              <View style={styles.priceContainer}>
                                <Text style={styles.priceLabel}>
                                  Présentiel
                                </Text>
                                <Text style={styles.priceValue}>
                                  {tutor.inPersonRate ?? tutor.hourlyRate}€/h
                                </Text>
                              </View>
                            </>
                          )}
                          {!tutor.inPersonAvailable && (
                            <>
                              <View style={styles.priceDivider} />
                              <View style={styles.priceContainer}>
                                <Text style={styles.priceLabel}>Format</Text>
                                <Text style={styles.priceValueMuted}>
                                  En ligne uniquement
                                </Text>
                              </View>
                            </>
                          )}
                        </View>
                        <View style={styles.tutorCtaRow}>
                          <Text style={styles.tutorCtaText}>
                            Voir le profil
                          </Text>
                          <ChevronRight size={16} color={colors.primary} />
                        </View>
                      </HapticPressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <>
                {/* Filtre par enfant */}
                <View style={styles.childFilterSection}>
                  <View style={styles.filterHeader}>
                    <Users size={16} color={colors.textPrimary} />
                    <Text style={styles.filterTitle}>Pour</Text>
                    {selectedChild !== "all" && (
                      <TouchableOpacity
                        style={styles.clearButton}
                        onPress={() => setSelectedChild("all")}
                      >
                        <X size={14} color={colors.textSecondary} />
                        <Text style={styles.clearButtonText}>Effacer</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.childrenContainer}
                  >
                    <TouchableOpacity
                      style={[
                        styles.childChip,
                        selectedChild === "all" && styles.childChipActive,
                      ]}
                      onPress={() => setSelectedChild("all")}
                    >
                      <Text
                        style={[
                          styles.childChipText,
                          selectedChild === "all" && styles.childChipTextActive,
                        ]}
                      >
                        Tous
                      </Text>
                    </TouchableOpacity>
                    {children.map((child) => (
                      <TouchableOpacity
                        key={child.id}
                        style={[
                          styles.childChip,
                          selectedChild === child.id && {
                            backgroundColor: child.color + "15",
                            borderColor: child.color,
                          },
                        ]}
                        onPress={() => setSelectedChild(child.id)}
                      >
                        <View
                          style={[
                            styles.childDot,
                            { backgroundColor: child.color },
                          ]}
                        />
                        <Text
                          style={[
                            styles.childChipText,
                            selectedChild === child.id && {
                              color: child.color,
                            },
                          ]}
                        >
                          {child.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                {/* Recommandations */}
                <View style={styles.recommendationsList}>
                  {children.length === 0 ? (
                    <View style={styles.emptyRecommendations}>
                      <Text style={styles.emptyRecommendationsText}>
                        Ajoutez un enfant pour recevoir des recommandations
                        personnalisées.
                      </Text>
                    </View>
                  ) : (
                    recommendedTutors.map((tutor, index) => {
                      const child =
                        selectedChild === "all"
                          ? children[index % children.length]
                          : children.find((c) => c.id === selectedChild);
                      if (!child) return null;
                      const subject = getPrimarySubject(tutor);
                      const reason =
                        selectedChild !== "all"
                          ? "Recommandé selon son profil et ses besoins"
                          : "Recommandé parmi les meilleurs tuteurs";
                      const avatarSubject = getPrimarySubject(tutor);
                      const tutorInitial =
                        tutor.name.trim().charAt(0).toUpperCase() || "T";

                      return (
                        <View key={index} style={styles.recommendationCard}>
                          <View
                            style={[
                              styles.recommendationHeader,
                              { borderLeftColor: child.color },
                            ]}
                          >
                            <Text style={styles.recommendationFor}>
                              Pour {child.name}
                            </Text>
                            <View
                              style={[
                                styles.recommendationSubject,
                                { backgroundColor: subject.color + "15" },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.recommendationSubjectText,
                                  { color: subject.color },
                                ]}
                              >
                                {subject.name}
                              </Text>
                            </View>
                          </View>

                          <HapticPressable
                            style={styles.tutorCard}
                            onPress={() => {
                              if (isLoading) return;
                              if (!hasActiveSubscription) {
                                setShowSubscriptionModal(true);
                                return;
                              }
                              router.push(`/tutor/${tutor.id}`);
                            }}
                            hapticType="light"
                            scale={0.98}
                          >
                            <View style={styles.tutorHeader}>
                              <View
                                style={[
                                  styles.tutorAvatar,
                                  {
                                    backgroundColor: avatarSubject.color + "20",
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.tutorAvatarText,
                                    { color: avatarSubject.color },
                                  ]}
                                >
                                  {tutorInitial}
                                </Text>
                              </View>
                              <View style={styles.tutorInfo}>
                                <Text style={styles.tutorName}>
                                  {tutor.name}
                                </Text>
                                <Text style={styles.tutorSubline}>
                                  Specialite: {avatarSubject.name}
                                </Text>
                                <View style={styles.tutorRating}>
                                  <Star
                                    size={12}
                                    color="#F59E0B"
                                    fill="#F59E0B"
                                  />
                                  <Text style={styles.ratingText}>
                                    {tutor.rating}
                                  </Text>
                                  <Text style={styles.reviewsText}>
                                    ({tutor.reviewsCount})
                                  </Text>
                                </View>
                              </View>
                            </View>

                            <Text style={styles.recommendationReason}>
                              {reason}
                            </Text>

                            <View style={styles.tutorFooter}>
                              <View style={styles.priceContainer}>
                                <Text style={styles.priceLabel}>En ligne</Text>
                                <Text style={styles.priceValue}>
                                  {tutor.hourlyRate}€/h
                                </Text>
                              </View>
                              <View style={styles.priceDivider} />
                              <View style={styles.priceContainer}>
                                <Text style={styles.priceLabel}>
                                  Experience
                                </Text>
                                <Text
                                  style={styles.priceValueMuted}
                                  numberOfLines={1}
                                >
                                  {tutor.experience}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.tutorCtaRow}>
                              <Text style={styles.tutorCtaText}>
                                Ouvrir la fiche
                              </Text>
                              <ChevronRight size={16} color={colors.primary} />
                            </View>
                          </HapticPressable>
                        </View>
                      );
                    })
                  )}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      <SubscriptionRequiredModal
        visible={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
        onUpgrade={() => {
          setShowSubscriptionModal(false);
          router.push("/parent/profile/subscription");
        }}
      />

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          primaryLabel={feedback.primaryLabel}
          onPrimaryPress={feedback.onPrimaryPress}
          onDismiss={closeFeedback}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },

    // Header
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: THEME.spacing.xxl,
      paddingTop: 20,
      paddingBottom: THEME.spacing.lg,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.primary,
      letterSpacing: 1.2,
      fontWeight: "700",
      marginBottom: 4,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
    },
    headerBadge: {
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
    },
    headerBadgeText: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.primary,
    },

    scrollContent: {
      paddingBottom: 100,
    },

    // Stats Card
    statsCard: {
      backgroundColor: colors.surface,
      marginHorizontal: THEME.spacing.xxl,
      marginBottom: 20,
      padding: 20,
      borderRadius: THEME.radius.xxl,
      boxShadow: THEME.shadows.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statsRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
    },
    statItem: {
      alignItems: "center",
    },
    statValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    statLabel: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    statDivider: {
      width: 1,
      height: 30,
      backgroundColor: colors.border,
    },

    // Mode Toggle
    modeToggleContainer: {
      paddingHorizontal: THEME.spacing.xxl,
      marginBottom: 20,
    },
    modeToggle: {
      flexDirection: "row",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: THEME.radius.lg,
      padding: 4,
    },
    modeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
      borderRadius: THEME.radius.md,
      gap: 6,
    },
    modeButtonActive: {
      backgroundColor: colors.primary,
    },
    modeButtonText: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    modeButtonTextActive: {
      color: colors.textOnPrimary,
    },

    // Filters
    filtersSection: {
      paddingHorizontal: THEME.spacing.xxl,
      marginBottom: 20,
    },
    filterHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: THEME.spacing.sm,
      marginBottom: THEME.spacing.md,
    },
    filterTitle: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    subjectsContainer: {
      gap: 10,
    },
    subjectChip: {
      paddingHorizontal: THEME.spacing.lg,
      paddingVertical: THEME.spacing.sm,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subjectChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    subjectChipText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    subjectChipTextActive: {
      color: colors.textOnPrimary,
    },

    // Sort
    sortSection: {
      paddingHorizontal: THEME.spacing.xxl,
      marginBottom: 20,
    },
    sortHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: THEME.spacing.sm,
      marginBottom: THEME.spacing.md,
    },
    sortTitle: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    sortButtons: {
      flexDirection: "row",
      gap: 10,
    },
    sortButton: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: THEME.spacing.sm,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    sortButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    sortButtonText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    sortButtonTextActive: {
      color: colors.textOnPrimary,
    },

    // Tutors List
    tutorsList: {
      paddingHorizontal: THEME.spacing.xxl,
    },
    tutorsCount: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: THEME.spacing.md,
    },
    tutorCard: {
      backgroundColor: colors.surface,
      borderRadius: THEME.radius.xl,
      padding: THEME.spacing.lg,
      marginBottom: THEME.spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      boxShadow: THEME.shadows.card,
    },
    tutorHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: THEME.spacing.md,
    },
    tutorAvatar: {
      width: 48,
      height: 48,
      borderRadius: THEME.radius.lg,
      justifyContent: "center",
      alignItems: "center",
      marginRight: THEME.spacing.md,
    },
    tutorAvatarText: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      fontWeight: "600",
    },
    tutorInfo: {
      flex: 1,
    },
    tutorName: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    tutorSubline: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 3,
    },
    tutorRating: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 2,
    },
    ratingText: {
      fontSize: 13,
      color: colors.warning,
      fontWeight: "600",
    },
    reviewsText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    tutorSubjects: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: THEME.spacing.sm,
      marginBottom: 10,
    },
    subjectBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: THEME.radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subjectBadgeText: {
      fontSize: 11,
      fontWeight: "600",
    },
    subjectBadgeMore: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: THEME.radius.sm,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subjectBadgeMoreText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    tutorBio: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 8,
      lineHeight: 18,
    },
    tutorExperienceInline: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: THEME.spacing.md,
    },
    tutorFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: THEME.radius.md,
      padding: THEME.spacing.md,
      gap: THEME.spacing.md,
    },
    priceContainer: {
      flex: 1,
      alignItems: "center",
    },
    priceLabel: {
      fontSize: 10,
      color: colors.textMuted,
      marginBottom: 4,
      textTransform: "uppercase",
    },
    priceValue: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.success,
    },
    priceValueMuted: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    priceDivider: {
      width: 1,
      height: 30,
      backgroundColor: colors.border,
    },
    tutorCtaRow: {
      marginTop: 10,
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 4,
    },
    tutorCtaText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "700",
    },

    // Child Filter
    childFilterSection: {
      paddingHorizontal: THEME.spacing.xxl,
      marginBottom: 20,
    },
    clearButton: {
      flexDirection: "row",
      alignItems: "center",
      marginLeft: "auto",
      gap: 4,
    },
    clearButtonText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    childrenContainer: {
      gap: 10,
      marginTop: THEME.spacing.sm,
    },
    childChip: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: THEME.spacing.lg,
      paddingVertical: THEME.spacing.sm,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    childChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    childDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    childChipText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    childChipTextActive: {
      color: colors.textOnPrimary,
    },

    // Recommendations
    recommendationsList: {
      paddingHorizontal: THEME.spacing.xxl,
    },
    emptyRecommendations: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: THEME.radius.lg,
      padding: THEME.spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyRecommendationsText: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    recommendationCard: {
      marginBottom: THEME.spacing.lg,
    },
    recommendationHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: THEME.spacing.lg,
      paddingVertical: 10,
      backgroundColor: colors.surfaceSecondary,
      borderTopLeftRadius: THEME.radius.lg,
      borderTopRightRadius: THEME.radius.lg,
      borderLeftWidth: 4,
      borderColor: colors.primary,
    },
    recommendationFor: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    recommendationSubject: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: THEME.radius.sm,
    },
    recommendationSubjectText: {
      fontSize: 11,
      fontWeight: "600",
    },
    recommendationReason: {
      fontSize: 13,
      color: colors.textSecondary,
      fontStyle: "italic",
      marginBottom: THEME.spacing.md,
      lineHeight: 18,
    },

    // Source Button
    sourceButton: {
      backgroundColor: colors.surfaceSecondary,
      marginHorizontal: THEME.spacing.xxl,
      marginTop: THEME.spacing.sm,
      marginBottom: THEME.spacing.xxl,
      paddingVertical: THEME.spacing.md,
      borderRadius: 30,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    sourceButtonText: {
      fontSize: 15,
      color: colors.textSecondary,
      fontWeight: "600",
    },

    // Loading / Error states
    centeredState: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 60,
      paddingHorizontal: THEME.spacing.xxl,
    },
    centeredStateText: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: THEME.spacing.md,
      textAlign: "center",
    },
    retryButton: {
      marginTop: THEME.spacing.lg,
      backgroundColor: colors.primary,
      paddingHorizontal: 24,
      paddingVertical: 10,
      borderRadius: 30,
    },
    retryButtonText: {
      fontSize: 14,
      color: colors.textOnPrimary,
      fontWeight: "600",
    },

    // Pending Payment Sessions
    pendingSection: {
      marginHorizontal: 24,
      marginBottom: 20,
    },
    pendingSectionHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    pendingSectionHeaderMain: {
      flex: 1,
      marginRight: 8,
    },
    pendingSectionTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    pendingSectionTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    pendingSectionSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 3,
    },
    pendingHint: {
      fontSize: 12,
      color: colors.textMuted,
      marginBottom: 10,
    },
    pendingBadge: {
      backgroundColor: "#8B5CF6",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    pendingBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      fontWeight: "700",
      color: "#fff",
    },
    pendingCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: "#8B5CF638",
      boxShadow: THEME.shadows.card,
    },
    pendingCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    pendingCardLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    pendingAvatar: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "#8B5CF620",
      justifyContent: "center",
      alignItems: "center",
    },
    pendingAvatarText: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: "#8B5CF6",
    },
    pendingInfo: {
      flex: 1,
    },
    pendingTutorName: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    pendingSubjectText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    pendingAmountBadge: {
      marginLeft: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.success + "18",
      borderWidth: 1,
      borderColor: colors.success + "30",
    },
    pendingAmountText: {
      color: colors.success,
      fontSize: 13,
      fontWeight: "700",
    },
    pendingMetaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
      gap: 12,
    },
    pendingMetaItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      flex: 1,
    },
    pendingMetaText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.textMuted,
    },
    pendingBottomRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    pendingModeChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.primary + "14",
      borderWidth: 1,
      borderColor: colors.primary + "30",
    },
    pendingModeChipText: {
      fontSize: 11,
      color: colors.primary,
      fontWeight: "700",
      textTransform: "uppercase",
    },
    pendingPayBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#8B5CF6",
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 999,
    },
    pendingPayBtnText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      fontWeight: "600",
      color: "#fff",
    },
  });
