import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Search,
  Sparkles,
  BookOpen,
  Download,
  Play,
  Globe,
  FileText,
  Music,
  ChevronRight,
  X,
  ArrowLeft,
  Star,
  Filter,
  BookMarked,
  GraduationCap,
} from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { useAppSelector } from "@/store/hooks";
import { AnimatedSection, HapticPressable } from "@/components/ui";
import {
  useResources,
  useTrackResourceDownload,
  useRecordResourceView,
} from "@/hooks/api/resources";
import type { Resource } from "@/hooks/api/resources";
import { useOpenResourceExternally } from "@/hooks/useOpenResourceExternally";

// ─── Constants ────────────────────────────────────────────────────────────────

const RESOURCE_TYPE_META: Record<
  string,
  { label: string; icon: React.ElementType; color: string; bg: string }
> = {
  document: {
    label: "PDF",
    icon: FileText,
    color: "#6366F1",
    bg: "#EEF2FF",
  },
  video: { label: "Vidéo", icon: Play, color: "#F43F5E", bg: "#FFF1F2" },
  audio: { label: "Audio", icon: Music, color: "#F59E0B", bg: "#FFFBEB" },
  interactive: {
    label: "Interactif",
    icon: Globe,
    color: "#10B981",
    bg: "#ECFDF5",
  },
  image: { label: "Image", icon: Star, color: "#8B5CF6", bg: "#F5F3FF" },
  other: { label: "Autre", icon: BookOpen, color: "#64748B", bg: "#F1F5F9" },
};

const TYPE_FILTERS = [
  { key: "all", label: "Tout" },
  { key: "document", label: "PDF" },
  { key: "video", label: "Vidéo" },
  { key: "audio", label: "Audio" },
  { key: "interactive", label: "Interactif" },
] as const;

const GRADE_OPTIONS = [
  "Maternelle",
  "CP",
  "CE1",
  "CE2",
  "CM1",
  "CM2",
  "6ème",
  "5ème",
  "4ème",
  "3ème",
];

function getTypeMeta(type: string) {
  return RESOURCE_TYPE_META[type.toLowerCase()] ?? RESOURCE_TYPE_META.other;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ChildResourcesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const user = useAppSelector((state) => state.auth.user);
  const childGrade = user?.grade ?? null;
  const { data: allResources = [], isLoading, refetch } = useResources();
  const trackDownload = useTrackResourceDownload();
  const recordView = useRecordResourceView();

  const [searchQuery, setSearchQuery] = useState("");
  const { open: openResourceExternally } = useOpenResourceExternally();
  const [openError, setOpenError] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedGrade, setSelectedGrade] = useState<string | null>(childGrade);
  const [viewerResource, setViewerResource] = useState<Resource | null>(null);

  // Only show entitled resources (parent purchased), exclude games
  const entitledResources = useMemo(
    () => allResources.filter((r) => r.hasEntitlement === true && !r.isGame),
    [allResources],
  );

  // Extract unique subjects
  const subjects = useMemo(() => {
    const set = new Set<string>();
    entitledResources.forEach((r) => {
      if (r.subject) set.add(r.subject);
    });
    return Array.from(set).sort();
  }, [entitledResources]);

  // Filter resources
  const filteredResources = useMemo(() => {
    let result = entitledResources;

    // Grade filter — null means "Tous niveaux" (show all)
    if (selectedGrade) {
      result = result.filter(
        (r) => r.grade === selectedGrade || r.grade === null,
      );
    }

    if (selectedSubject) {
      result = result.filter(
        (r) => r.subject?.toLowerCase() === selectedSubject.toLowerCase(),
      );
    }

    if (selectedType !== "all") {
      result = result.filter(
        (r) => r.type?.toLowerCase() === selectedType.toLowerCase(),
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((r) => r.title?.toLowerCase().includes(q));
    }

    return result;
  }, [
    entitledResources,
    selectedGrade,
    selectedSubject,
    selectedType,
    searchQuery,
  ]);

  // ─── Actions ──────────────────────────────────────────────────────────

  const handleOpenResource = useCallback(
    async (resource: Resource) => {
      const result = await openResourceExternally(resource.id);
      if (result.success) {
        trackDownload.mutate(resource.id);
        recordView.mutate(resource.id);
      } else {
        setOpenError(result.error);
      }
    },
    [openResourceExternally, trackDownload, recordView],
  );

  // ─── Render Helpers ───────────────────────────────────────────────────

  const renderGradeChips = () => {
    // When child has a registered grade, server enforces scope —
    // show a static badge instead of a chooser to avoid confusion.
    if (childGrade) {
      return (
        <View style={[styles.chipsContainer, { flexDirection: "row" }]}>
          <View style={[styles.chip, styles.chipActive]}>
            <GraduationCap size={14} color="#FFFFFF" />
            <Text style={[styles.chipText, styles.chipTextActive]}>
              {childGrade}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsContainer}
      >
        <HapticPressable
          hapticType="selection"
          onPress={() => setSelectedGrade(null)}
          style={[styles.chip, !selectedGrade && styles.chipActive]}
        >
          <GraduationCap
            size={14}
            color={!selectedGrade ? "#FFFFFF" : colors.accent}
          />
          <Text
            style={[styles.chipText, !selectedGrade && styles.chipTextActive]}
          >
            Tous
          </Text>
        </HapticPressable>
        {GRADE_OPTIONS.map((grade) => {
          const isActive = selectedGrade === grade;
          return (
            <HapticPressable
              key={grade}
              hapticType="selection"
              onPress={() => setSelectedGrade(isActive ? null : grade)}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, isActive && styles.chipTextActive]}
                numberOfLines={1}
              >
                {grade}
              </Text>
            </HapticPressable>
          );
        })}
      </ScrollView>
    );
  };

  const renderSubjectChips = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsContainer}
    >
      <HapticPressable
        hapticType="selection"
        onPress={() => setSelectedSubject(null)}
        style={[styles.chip, !selectedSubject && styles.chipActive]}
      >
        <BookMarked
          size={14}
          color={!selectedSubject ? "#FFFFFF" : colors.accent}
        />
        <Text
          style={[styles.chipText, !selectedSubject && styles.chipTextActive]}
        >
          Tout
        </Text>
      </HapticPressable>
      {subjects.map((subject) => {
        const isActive = selectedSubject === subject;
        return (
          <HapticPressable
            key={subject}
            hapticType="selection"
            onPress={() => setSelectedSubject(isActive ? null : subject)}
            style={[styles.chip, isActive && styles.chipActive]}
          >
            <Text
              style={[styles.chipText, isActive && styles.chipTextActive]}
              numberOfLines={1}
            >
              {subject}
            </Text>
          </HapticPressable>
        );
      })}
    </ScrollView>
  );

  const renderTypeFilters = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.typeFiltersContainer}
    >
      {TYPE_FILTERS.map((tf) => {
        const isActive = selectedType === tf.key;
        return (
          <HapticPressable
            key={tf.key}
            hapticType="selection"
            onPress={() => setSelectedType(tf.key)}
            style={[styles.typeChip, isActive && styles.typeChipActive]}
          >
            <Text
              style={[
                styles.typeChipText,
                isActive && styles.typeChipTextActive,
              ]}
            >
              {tf.label}
            </Text>
          </HapticPressable>
        );
      })}
    </ScrollView>
  );

  const renderResourceCard = (resource: Resource) => {
    const meta = getTypeMeta(resource.type ?? "other");
    const TypeIcon = meta.icon;

    return (
      <AnimatedSection key={resource.id}>
        <HapticPressable
          hapticType="light"
          onPress={() => setViewerResource(resource)}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${resource.title}`}
          style={styles.card}
        >
          {/* Type badge */}
          <View style={[styles.typeBadge, { backgroundColor: meta.bg }]}>
            <TypeIcon size={16} color={meta.color} />
            <Text style={[styles.typeBadgeText, { color: meta.color }]}>
              {meta.label}
            </Text>
          </View>

          {/* Content */}
          <Text style={styles.cardSubject} numberOfLines={1}>
            {resource.subject}
          </Text>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {resource.title}
          </Text>

          {/* Footer */}
          <View style={styles.cardFooter}>
            <View style={styles.cardStat}>
              <Download size={14} color={colors.textMuted} />
              <Text style={styles.cardStatText}>{resource.downloads ?? 0}</Text>
            </View>

            <View style={[styles.openButton, { backgroundColor: meta.bg }]}>
              <ChevronRight size={18} color={meta.color} />
            </View>
          </View>
        </HapticPressable>
      </AnimatedSection>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrapper}>
        <BookOpen size={48} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>Ta bibliothèque est vide</Text>
      <Text style={styles.emptySubtitle}>
        Demande à ton parent d{"'"}ajouter des ressources pour toi ! 📚
      </Text>
    </View>
  );

  const renderNoResults = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrapper}>
        <Search size={48} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>Aucun résultat</Text>
      <Text style={styles.emptySubtitle}>
        Essaie avec d{"'"}autres mots ou change les filtres ! 🔍
      </Text>
    </View>
  );

  // ─── Viewer Modal ─────────────────────────────────────────────────────

  const renderViewerModal = () => {
    if (!viewerResource) return null;
    const meta = getTypeMeta(viewerResource.type ?? "other");
    const TypeIcon = meta.icon;

    return (
      <Modal
        visible={!!viewerResource}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setViewerResource(null)}
      >
        <View style={styles.modalContainer}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <HapticPressable
              hapticType="light"
              onPress={() => setViewerResource(null)}
              style={styles.modalBackBtn}
            >
              <ArrowLeft size={20} color={colors.textPrimary} />
            </HapticPressable>
            <Text style={styles.modalHeaderTitle} numberOfLines={1}>
              Détails
            </Text>
            <View style={{ width: 42 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.modalBody}
            showsVerticalScrollIndicator={false}
          >
            {/* Hero section */}
            <View style={[styles.modalHero, { backgroundColor: meta.bg }]}>
              <TypeIcon size={56} color={meta.color} />
              <View
                style={[styles.modalTypePill, { backgroundColor: meta.color }]}
              >
                <Text style={styles.modalTypePillText}>{meta.label}</Text>
              </View>
            </View>

            {/* Info */}
            <View style={styles.modalInfo}>
              <Text style={styles.modalSubject}>{viewerResource.subject}</Text>
              <Text style={styles.modalTitle}>{viewerResource.title}</Text>

              {viewerResource.description ? (
                <Text style={styles.modalDescription}>
                  {viewerResource.description}
                </Text>
              ) : null}

              {/* Stats row */}
              <View style={styles.modalStatsRow}>
                <View style={styles.modalStatItem}>
                  <Download size={16} color={colors.accent} />
                  <Text style={styles.modalStatValue}>
                    {viewerResource.downloads ?? 0}
                  </Text>
                  <Text style={styles.modalStatLabel}>télécharg.</Text>
                </View>
                <View style={styles.modalStatDivider} />
                <View style={styles.modalStatItem}>
                  <BookOpen size={16} color={colors.accent} />
                  <Text style={styles.modalStatValue}>
                    {viewerResource.views ?? 0}
                  </Text>
                  <Text style={styles.modalStatLabel}>vues</Text>
                </View>
                <View style={styles.modalStatDivider} />
                <View style={styles.modalStatItem}>
                  <Star size={16} color={colors.accent} />
                  <Text style={styles.modalStatValue}>{meta.label}</Text>
                  <Text style={styles.modalStatLabel}>type</Text>
                </View>
              </View>
            </View>

            {/* Uploader info */}
            {viewerResource.uploader?.email ? (
              <View style={styles.uploaderRow}>
                <View style={styles.uploaderAvatar}>
                  <Text style={styles.uploaderAvatarText}>
                    {viewerResource.uploader.email.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.uploaderLabel}>Ajouté par</Text>
                  <Text style={styles.uploaderName} numberOfLines={1}>
                    {viewerResource.uploader.email}
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Action button */}
          <View style={styles.modalFooter}>
            <HapticPressable
              hapticType="medium"
              onPress={() => {
                setViewerResource(null);
                handleOpenResource(viewerResource);
              }}
              style={[styles.openResourceBtn, { backgroundColor: meta.color }]}
            >
              {viewerResource.type?.toLowerCase() === "interactive" ? (
                <Globe size={20} color="#FFFFFF" />
              ) : viewerResource.type?.toLowerCase() === "video" ? (
                <Play size={20} color="#FFFFFF" />
              ) : viewerResource.type?.toLowerCase() === "audio" ? (
                <Music size={20} color="#FFFFFF" />
              ) : (
                <Download size={20} color="#FFFFFF" />
              )}
              <Text style={styles.openResourceBtnText}>
                {viewerResource.type?.toLowerCase() === "interactive"
                  ? "Ouvrir l\u2019activité"
                  : viewerResource.type?.toLowerCase() === "video"
                    ? "Regarder la vidéo"
                    : viewerResource.type?.toLowerCase() === "audio"
                      ? "Écouter"
                      : "Ouvrir"}
              </Text>
            </HapticPressable>
          </View>
        </View>
      </Modal>
    );
  };

  // ─── Main Render ──────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerLabelRow}>
            <Sparkles size={13} color={colors.accent} />
            <Text style={styles.headerLabel}>BIBLIOTHÈQUE</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            Ma bibliothèque
          </Text>
        </View>
        <View style={styles.headerActions}>
          <HapticPressable
            hapticType="light"
            onPress={() => refetch()}
            accessibilityRole="button"
            accessibilityLabel="Actualiser la bibliothèque"
            style={styles.iconBtn}
          >
            <BookMarked size={20} color={colors.accent} />
          </HapticPressable>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBar}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Chercher une ressource…"
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <HapticPressable
              hapticType="light"
              onPress={() => setSearchQuery("")}
              style={styles.searchClear}
            >
              <X size={16} color={colors.textMuted} />
            </HapticPressable>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Chargement de ta bibliothèque…</Text>
        </View>
      ) : entitledResources.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderEmptyState()}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Grade chips */}
          <View style={styles.filterSection}>
            <View style={styles.filterLabelRow}>
              <GraduationCap size={14} color={colors.textSecondary} />
              <Text style={styles.filterLabel}>NIVEAU</Text>
            </View>
            {renderGradeChips()}
          </View>

          {/* Subject chips */}
          <View style={styles.filterSection}>
            <View style={styles.filterLabelRow}>
              <Filter size={14} color={colors.textSecondary} />
              <Text style={styles.filterLabel}>Matière</Text>
            </View>
            {renderSubjectChips()}
          </View>

          {/* Type filters */}
          <View style={styles.filterSection}>
            <View style={styles.filterLabelRow}>
              <BookOpen size={14} color={colors.textSecondary} />
              <Text style={styles.filterLabel}>Type</Text>
            </View>
            {renderTypeFilters()}
          </View>

          {/* Results count */}
          <View style={styles.resultsRow}>
            <Text style={styles.resultsText}>
              {filteredResources.length}{" "}
              {filteredResources.length === 1 ? "ressource" : "ressources"}
            </Text>
          </View>

          {/* Resource cards */}
          {filteredResources.length > 0 ? (
            <View style={styles.cardsGrid}>
              {filteredResources.map(renderResourceCard)}
            </View>
          ) : (
            renderNoResults()
          )}

          {/* Bottom spacer for tab bar */}
          <View style={{ height: 120 }} />
        </ScrollView>
      )}

      {renderViewerModal()}

      <Modal
        visible={!!openError}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenError(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.errorModalOverlay}
          onPress={() => setOpenError(null)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.errorModalContent}
            onPress={() => {}}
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
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    // Container
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },

    // Header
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
    headerLabelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    headerLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 11,
      color: colors.accent,
      letterSpacing: 1.5,
      fontWeight: "800",
    },
    title: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      fontWeight: "700",
      color: colors.textPrimary,
      marginTop: 2,
    },
    headerActions: {
      flexDirection: "row",
      gap: 10,
    },
    iconBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    // Search
    searchWrapper: {
      paddingHorizontal: 24,
      marginBottom: 8,
    },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    searchInput: {
      flex: 1,
      fontFamily: FONTS.primary,
      fontSize: 15,
      color: colors.textPrimary,
      padding: 0,
    },
    searchClear: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceTertiary,
      justifyContent: "center",
      alignItems: "center",
    },

    // Loading
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: 16,
    },
    loadingText: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textMuted,
    },

    // Scroll content
    scrollContent: {
      paddingTop: 8,
    },

    // Filter sections
    filterSection: {
      marginBottom: 12,
    },
    filterLabelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 24,
      marginBottom: 10,
    },
    filterLabel: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.8,
    },

    // Subject chips
    chipsContainer: {
      paddingHorizontal: 24,
      gap: 8,
      flexDirection: "row",
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    chipText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    chipTextActive: {
      color: "white",
    },

    // Type filters
    typeFiltersContainer: {
      paddingHorizontal: 24,
      gap: 8,
      flexDirection: "row",
    },
    typeChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    typeChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    typeChipText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    typeChipTextActive: {
      color: "white",
    },

    // Results
    resultsRow: {
      paddingHorizontal: 24,
      marginTop: 8,
      marginBottom: 16,
    },
    resultsText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: "600",
    },

    // Cards grid
    cardsGrid: {
      paddingHorizontal: 24,
      gap: 16,
    },

    // Resource card
    card: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    typeBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      marginBottom: 14,
    },
    typeBadgeText: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      fontWeight: "700",
    },
    cardSubject: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.accent,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 4,
    },
    cardTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
      marginBottom: 14,
      lineHeight: 24,
    },
    cardFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardStat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    cardStatText: {
      fontFamily: FONTS.primary,
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: "500",
    },
    openButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },

    // Empty state
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 48,
      paddingVertical: 80,
    },
    emptyIconWrapper: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
      textAlign: "center",
      marginBottom: 8,
    },
    emptySubtitle: {
      fontFamily: FONTS.primary,
      fontSize: 15,
      color: colors.textMuted,
      textAlign: "center",
      lineHeight: 22,
    },

    // ─── Modal ──────────────────────────────────────────────────────────

    modalContainer: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    modalBackBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalHeaderTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: colors.textPrimary,
      fontWeight: "700",
      flex: 1,
      textAlign: "center",
    },
    modalBody: {
      paddingBottom: 32,
    },

    // Modal hero
    modalHero: {
      height: 200,
      justifyContent: "center",
      alignItems: "center",
      gap: 16,
    },
    modalTypePill: {
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderRadius: 20,
    },
    modalTypePillText: {
      fontFamily: FONTS.secondary,
      fontSize: 13,
      color: "#FFFFFF",
      fontWeight: "700",
    },

    // Modal info
    modalInfo: {
      paddingHorizontal: 24,
      paddingTop: 24,
    },
    modalSubject: {
      fontFamily: FONTS.secondary,
      fontSize: 12,
      color: colors.accent,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 6,
    },
    modalTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
      marginBottom: 12,
      lineHeight: 32,
    },
    modalDescription: {
      fontFamily: FONTS.primary,
      fontSize: 15,
      color: colors.textSecondary,
      lineHeight: 24,
      marginBottom: 20,
    },

    // Modal stats
    modalStatsRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 20,
      marginTop: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalStatItem: {
      flex: 1,
      alignItems: "center",
      gap: 4,
    },
    modalStatValue: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    modalStatLabel: {
      fontFamily: FONTS.primary,
      fontSize: 12,
      color: colors.textMuted,
    },
    modalStatDivider: {
      width: 1,
      height: 36,
      backgroundColor: colors.border,
    },

    // Uploader
    uploaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: 24,
      marginTop: 20,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    uploaderAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    uploaderAvatarText: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.accent,
    },
    uploaderLabel: {
      fontFamily: FONTS.primary,
      fontSize: 12,
      color: colors.textMuted,
      marginBottom: 2,
    },
    uploaderName: {
      fontFamily: FONTS.secondary,
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
    },

    // Modal footer
    modalFooter: {
      paddingHorizontal: 24,
      paddingVertical: 16,
      paddingBottom: 36,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceTertiary,
    },
    openResourceBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingVertical: 16,
      borderRadius: 20,
    },
    openResourceBtnText: {
      fontFamily: FONTS.fredoka,
      fontSize: 17,
      color: "#FFFFFF",
      fontWeight: "500",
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
      backgroundColor: colors.primary,
      borderRadius: 20,
    },
    errorModalBtnText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "600",
    },
  });
