import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  FlatList,
  Modal,
  Alert,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search,
  BookOpen,
  User as UserIcon,
  GraduationCap,
  Lock,
  X,
  ShoppingCart,
  Plus,
  CheckCircle2,
} from "lucide-react-native";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useMyLessons, useAllLessons } from "@/hooks/api/lessons";
import { Lesson } from "@/hooks/api/lessons/api";
import { useSubjectMap } from "@/hooks/api/subjects";
import { useResources, useAddToLibrary } from "@/hooks/api/resources";
import { resourceKeys } from "@/hooks/api/resources/keys";
import { Resource } from "@/hooks/api/resources/api";
import { usePayment } from "@/hooks/usePayment";

interface LessonPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (lesson: Lesson) => void;
  childGrade?: string;
}

type LessonWithAuthor = Lesson & { __source: "mine" | "tutor" };

export default function LessonPickerSheet({
  visible,
  onClose,
  onSelect,
  childGrade,
}: LessonPickerSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const qc = useQueryClient();
  const { data: resources = [] } = useResources({ status: "PUBLISHED" });
  const resourcesById = useMemo(() => {
    const m = new Map<string, Resource>();
    for (const r of resources) m.set(r.id, r);
    return m;
  }, [resources]);
  const resourceEntitlementMap = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const r of resources) m.set(r.id, !!r.hasEntitlement);
    return m;
  }, [resources]);

  const addToLibraryMutation = useAddToLibrary();
  const { payForResource } = usePayment();
  const [pendingLesson, setPendingLesson] = useState<Lesson | null>(null);
  const [resolvingResourceId, setResolvingResourceId] = useState<string | null>(
    null,
  );

  const { data: myLessons = [], isLoading: loadingMine } = useMyLessons();
  const { data: tutorLessons = [], isLoading: loadingTutor } = useAllLessons(
    childGrade ? { grade: childGrade } : undefined,
  );
  const subjectMap = useSubjectMap();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("Tous");

  const isLoading = loadingMine || loadingTutor;

  const combined: LessonWithAuthor[] = useMemo(() => {
    const myIds = new Set(myLessons.map((l) => l.id));
    const tagged: LessonWithAuthor[] = [
      ...myLessons.map((l) => ({ ...l, __source: "mine" as const })),
      ...tutorLessons
        .filter((l) => !myIds.has(l.id))
        .map((l) => ({ ...l, __source: "tutor" as const })),
    ];
    return tagged;
  }, [myLessons, tutorLessons]);

  const subjectOptions = useMemo(() => {
    const ids = Array.from(new Set(combined.map((l) => l.subjectId)));
    return ["Tous", ...ids];
  }, [combined]);

  const filtered = useMemo(() => {
    return combined.filter((l) => {
      const matchesSearch =
        !searchQuery ||
        l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.description?.toLowerCase().includes(searchQuery.toLowerCase()) ??
          false);
      const matchesSubject =
        selectedSubject === "Tous" || l.subjectId === selectedSubject;
      return matchesSearch && matchesSubject;
    });
  }, [combined, searchQuery, selectedSubject]);

  const countLocked = (lesson: Lesson) =>
    lesson.materials.reduce((acc, m) => {
      if (!m.resourceId) return acc;
      const entitled = resourceEntitlementMap.get(m.resourceId);
      return entitled === false ? acc + 1 : acc;
    }, 0);

  const handleSelect = (lesson: Lesson) => {
    if (countLocked(lesson) > 0) {
      setPendingLesson(lesson);
      return;
    }
    onSelect(lesson);
    onClose();
  };

  const pendingLockedMaterials = useMemo(() => {
    if (!pendingLesson) return [];
    return pendingLesson.materials.flatMap((m) => {
      if (!m.resourceId) return [];
      const resource = resourcesById.get(m.resourceId);
      if (!resource || resource.hasEntitlement) return [];
      return [{ material: m, resource }];
    });
  }, [pendingLesson, resourcesById]);

  const allPendingResolved = pendingLockedMaterials.length === 0;

  const handleResolveResource = async (resource: Resource) => {
    setResolvingResourceId(resource.id);
    try {
      if (resource.isPaid) {
        const { success, error } = await payForResource(resource.id);
        if (!success) {
          Alert.alert(
            "Paiement échoué",
            error && error !== "PROCESSING"
              ? error
              : "Le paiement n'a pas pu être traité.",
          );
          return;
        }
      } else {
        await addToLibraryMutation.mutateAsync(resource.id);
      }
      await qc.invalidateQueries({ queryKey: resourceKeys.lists() });
    } finally {
      setResolvingResourceId(null);
    }
  };

  const handleImportAnyway = () => {
    if (!pendingLesson) return;
    const lesson = pendingLesson;
    setPendingLesson(null);
    onSelect(lesson);
    onClose();
  };

  const handleImportResolved = () => {
    if (!pendingLesson) return;
    const lesson = pendingLesson;
    setPendingLesson(null);
    onSelect(lesson);
    onClose();
  };

  const renderLesson = ({ item: l }: { item: LessonWithAuthor }) => {
    const subjectName = subjectMap.get(l.subjectId)?.name ?? l.subjectId;
    const subjectColor = subjectMap.get(l.subjectId)?.color ?? colors.accent;
    const lockedCount = l.materials.reduce((acc, m) => {
      if (!m.resourceId) return acc;
      const entitled = resourceEntitlementMap.get(m.resourceId);
      // `undefined` means resource not yet loaded — treat as unknown/not locked
      return entitled === false ? acc + 1 : acc;
    }, 0);
    return (
      <TouchableOpacity
        style={styles.lessonRow}
        onPress={() => handleSelect(l)}
        activeOpacity={0.7}
      >
        <View
          style={[styles.lessonIcon, { backgroundColor: subjectColor + "22" }]}
        >
          <BookOpen size={18} color={subjectColor} />
        </View>
        <View style={styles.lessonInfo}>
          <Text style={styles.lessonTitle} numberOfLines={1}>
            {l.title}
          </Text>
          {l.description ? (
            <Text style={styles.lessonDesc} numberOfLines={1}>
              {l.description}
            </Text>
          ) : null}
          <View style={styles.lessonMeta}>
            <View
              style={[
                styles.subjectBadge,
                { backgroundColor: subjectColor + "15" },
              ]}
            >
              <Text style={[styles.subjectBadgeText, { color: subjectColor }]}>
                {subjectName}
              </Text>
            </View>
            {l.grade ? (
              <View style={styles.gradeBadge}>
                <GraduationCap size={11} color={colors.textSecondary} />
                <Text style={styles.gradeBadgeText}>{l.grade}</Text>
              </View>
            ) : null}
            <View
              style={[
                styles.authorBadge,
                l.__source === "mine"
                  ? { backgroundColor: colors.accentLight }
                  : styles.authorBadgeTutor,
              ]}
            >
              <UserIcon
                size={11}
                color={
                  l.__source === "mine" ? colors.accent : colors.textSecondary
                }
              />
              <Text
                style={[
                  styles.authorBadgeText,
                  {
                    color:
                      l.__source === "mine"
                        ? colors.accent
                        : colors.textSecondary,
                  },
                ]}
              >
                {l.__source === "mine" ? "Moi" : "Tuteur"}
              </Text>
            </View>
            {l.materials.length > 0 ? (
              <Text style={styles.materialsCount}>
                {l.materials.length} ressource
                {l.materials.length > 1 ? "s" : ""}
              </Text>
            ) : null}
            {lockedCount > 0 ? (
              <View style={styles.lockedBadge}>
                <Lock size={10} color={colors.textMuted} />
                <Text style={styles.lockedBadgeText}>
                  {lockedCount} verrouillée{lockedCount > 1 ? "s" : ""}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Choisir une leçon"
      subtitle="Sélectionner une leçon à planifier"
      maxHeight="88%"
    >
      {/* Search */}
      <View style={styles.searchRow}>
        <Search size={16} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Subject filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipContent}
      >
        {subjectOptions.map((subjectId) => {
          const active = selectedSubject === subjectId;
          const label =
            subjectId === "Tous"
              ? "Tous"
              : (subjectMap.get(subjectId)?.name ?? subjectId);
          const subjectColor =
            subjectId === "Tous"
              ? colors.accent
              : (subjectMap.get(subjectId)?.color ?? colors.accent);
          return (
            <TouchableOpacity
              key={subjectId}
              style={[
                styles.chip,
                active && {
                  backgroundColor: subjectColor + "22",
                  borderColor: subjectColor,
                },
              ]}
              onPress={() => setSelectedSubject(subjectId)}
            >
              <Text
                style={[styles.chipText, active && { color: subjectColor }]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Lesson list */}
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={{ marginTop: 24 }}
        />
      ) : filtered.length === 0 ? (
        <Text style={styles.emptyText}>
          {combined.length === 0
            ? "Aucune leçon disponible. Créez-en une depuis la bibliothèque."
            : "Aucune leçon trouvée"}
        </Text>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(l) => l.id}
          renderItem={renderLesson}
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      <Modal
        visible={!!pendingLesson}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingLesson(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Ressources verrouillées</Text>
                <Text style={styles.modalSubtitle} numberOfLines={2}>
                  {pendingLesson?.title}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setPendingLesson(null)}
                style={styles.modalClose}
              >
                <X size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {allPendingResolved ? (
              <View style={styles.modalResolvedRow}>
                <CheckCircle2 size={16} color="#10B981" />
                <Text style={styles.modalResolvedText}>
                  Toutes les ressources sont maintenant accessibles.
                </Text>
              </View>
            ) : (
              <Text style={styles.modalBodyText}>
                Cette leçon contient des ressources auxquelles vous n&apos;avez
                pas accès. Votre enfant ne les verra pas tant qu&apos;elles ne
                sont pas débloquées.
              </Text>
            )}

            <ScrollView style={styles.modalList}>
              {pendingLockedMaterials.map(({ material, resource }) => {
                const isBusy = resolvingResourceId === resource.id;
                const priceLabel = resource.isPaid
                  ? resource.price
                    ? `${(resource.price / 100).toFixed(2)} €`
                    : "Payant"
                  : "Gratuit";
                return (
                  <View key={material.id} style={styles.modalResourceRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalResourceTitle} numberOfLines={1}>
                        {resource.title}
                      </Text>
                      <Text style={styles.modalResourcePrice}>
                        {priceLabel}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.modalActionBtn,
                        {
                          backgroundColor: resource.isPaid
                            ? colors.accent
                            : colors.accentLight,
                        },
                        isBusy && { opacity: 0.6 },
                      ]}
                      disabled={isBusy}
                      onPress={() => handleResolveResource(resource)}
                    >
                      {isBusy ? (
                        <ActivityIndicator
                          size="small"
                          color={resource.isPaid ? "#fff" : colors.accent}
                        />
                      ) : resource.isPaid ? (
                        <>
                          <ShoppingCart size={12} color="#fff" />
                          <Text style={styles.modalActionBtnText}>Acheter</Text>
                        </>
                      ) : (
                        <>
                          <Plus size={12} color={colors.accent} />
                          <Text
                            style={[
                              styles.modalActionBtnText,
                              { color: colors.accent },
                            ]}
                          >
                            Ajouter
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalSecondaryBtn}
                onPress={handleImportAnyway}
              >
                <Text style={styles.modalSecondaryBtnText}>
                  Importer quand même
                </Text>
              </TouchableOpacity>
              {allPendingResolved ? (
                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={handleImportResolved}
                >
                  <Text style={styles.modalPrimaryBtnText}>Importer</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </BottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      padding: 0,
    },
    chipScroll: { marginBottom: 16 },
    chipContent: { gap: 8, paddingRight: 4 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    chipText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    lessonRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      gap: 12,
    },
    lessonIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    lessonInfo: { flex: 1 },
    lessonTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    lessonDesc: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      marginTop: 2,
    },
    lessonMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 6,
      flexWrap: "wrap",
    },
    subjectBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    subjectBadgeText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
    },
    gradeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    gradeBadgeText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    authorBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    authorBadgeTutor: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    authorBadgeText: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
    },
    materialsCount: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
    lockedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    lockedBadgeText: {
      fontSize: 10,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      fontWeight: "600",
    },
    separator: { height: 8 },
    emptyText: {
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: FONTS.secondary,
      fontSize: 14,
      marginTop: 24,
      paddingHorizontal: 16,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    modalCard: {
      width: "100%",
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 18,
      maxHeight: "80%",
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginBottom: 12,
    },
    modalTitle: {
      fontSize: 16,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    modalSubtitle: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      marginTop: 2,
    },
    modalClose: {
      padding: 4,
    },
    modalBodyText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      lineHeight: 18,
      marginBottom: 12,
    },
    modalResolvedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 10,
      borderRadius: 10,
      backgroundColor: "#10B98118",
      marginBottom: 12,
    },
    modalResolvedText: {
      flex: 1,
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: "#10B981",
      fontWeight: "600",
    },
    modalList: {
      maxHeight: 260,
    },
    modalResourceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    modalResourceTitle: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    modalResourcePrice: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
      marginTop: 2,
    },
    modalActionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: 10,
      minWidth: 88,
      justifyContent: "center",
    },
    modalActionBtnText: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
      color: "#fff",
    },
    modalFooter: {
      flexDirection: "row",
      gap: 10,
      marginTop: 14,
    },
    modalSecondaryBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalSecondaryBtnText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    modalPrimaryBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
      backgroundColor: colors.accent,
    },
    modalPrimaryBtnText: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      fontWeight: "700",
      color: "#fff",
    },
  });
