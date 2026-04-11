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
} from "react-native";
import {
  Search,
  BookOpen,
  User as UserIcon,
  GraduationCap,
  Lock,
} from "lucide-react-native";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useMyLessons, useAllLessons } from "@/hooks/api/lessons";
import { Lesson } from "@/hooks/api/lessons/api";
import { useSubjectMap } from "@/hooks/api/subjects";
import { useResources } from "@/hooks/api/resources";

interface LessonPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (lesson: Lesson) => void;
}

type LessonWithAuthor = Lesson & { __source: "mine" | "tutor" };

export default function LessonPickerSheet({
  visible,
  onClose,
  onSelect,
}: LessonPickerSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: resources = [] } = useResources({ status: "PUBLISHED" });
  const resourceEntitlementMap = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const r of resources) m.set(r.id, !!r.hasEntitlement);
    return m;
  }, [resources]);

  const { data: myLessons = [], isLoading: loadingMine } = useMyLessons();
  const { data: tutorLessons = [], isLoading: loadingTutor } = useAllLessons();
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

  const handleSelect = (lesson: Lesson) => {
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
  });
