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
  CheckCircle2,
  Circle,
  FileText,
  Video,
  Puzzle,
  File,
} from "lucide-react-native";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { FONTS } from "@/config/fonts";
import { useResources } from "@/hooks/api/resources";
import { useSubjectMap } from "@/hooks/api/subjects";
import { Resource } from "@/hooks/api/resources/api";

interface ResourcePickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (resourceIds: string[]) => void;
  selectedIds: string[];
  subjectFilter?: string;
}

function resourceTypeIcon(type: string, color: string, size = 16) {
  switch (type) {
    case "video":
      return <Video size={size} color={color} />;
    case "interactive":
      return <Puzzle size={size} color={color} />;
    case "document":
      return <FileText size={size} color={color} />;
    default:
      return <File size={size} color={color} />;
  }
}

export default function ResourcePickerSheet({
  visible,
  onClose,
  onSelect,
  selectedIds,
  subjectFilter,
}: ResourcePickerSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: resources = [], isLoading } = useResources({
    status: "PUBLISHED",
  });
  const subjectMap = useSubjectMap();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjectFilter ?? "Tous",
  );
  const [localSelected, setLocalSelected] = useState<string[]>(selectedIds);

  // Sync localSelected when sheet opens
  React.useEffect(() => {
    if (visible) setLocalSelected(selectedIds);
  }, [visible, selectedIds]);

  const subjectOptions = useMemo(() => {
    const ids = Array.from(new Set(resources.map((r) => r.subject)));
    return ["Tous", ...ids];
  }, [resources]);

  const filtered = useMemo(() => {
    return resources.filter((r) => {
      const matchesSearch =
        !searchQuery ||
        r.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSubject =
        selectedSubject === "Tous" || r.subject === selectedSubject;
      return matchesSearch && matchesSubject;
    });
  }, [resources, searchQuery, selectedSubject]);

  const toggle = (id: string) => {
    setLocalSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const confirm = () => {
    onSelect(localSelected);
    onClose();
  };

  const renderResource = ({ item: r }: { item: Resource }) => {
    const checked = localSelected.includes(r.id);
    const subjectName = subjectMap.get(r.subject)?.name ?? r.subject;
    return (
      <TouchableOpacity
        style={[styles.resourceRow, checked && styles.resourceRowSelected]}
        onPress={() => toggle(r.id)}
        activeOpacity={0.7}
      >
        <View style={styles.resourceIcon}>
          {resourceTypeIcon(r.type, checked ? colors.accent : colors.textMuted)}
        </View>
        <View style={styles.resourceInfo}>
          <Text style={styles.resourceTitle} numberOfLines={1}>
            {r.title}
          </Text>
          <Text style={styles.resourceMeta}>{subjectName}</Text>
        </View>
        {checked ? (
          <CheckCircle2 size={20} color={colors.accent} />
        ) : (
          <Circle size={20} color={colors.border} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Ressources"
      subtitle="Sélectionner les ressources à attacher"
      maxHeight="88%"
      footer={
        <TouchableOpacity
          style={[
            styles.confirmBtn,
            localSelected.length === 0 && styles.confirmBtnDisabled,
          ]}
          onPress={confirm}
          disabled={localSelected.length === 0}
        >
          <Text style={styles.confirmBtnText}>
            Confirmer
            {localSelected.length > 0 ? ` (${localSelected.length})` : ""}
          </Text>
        </TouchableOpacity>
      }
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

      {/* Resource list */}
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={{ marginTop: 24 }}
        />
      ) : filtered.length === 0 ? (
        <Text style={styles.emptyText}>Aucune ressource trouvée</Text>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(r) => r.id}
          renderItem={renderResource}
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
    resourceRow: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      gap: 12,
    },
    resourceRowSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.accentLight,
    },
    resourceIcon: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
    },
    resourceInfo: { flex: 1 },
    resourceTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      color: colors.textPrimary,
    },
    resourceMeta: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      marginTop: 2,
    },
    separator: { height: 8 },
    emptyText: {
      textAlign: "center",
      color: colors.textMuted,
      fontFamily: FONTS.secondary,
      fontSize: 14,
      marginTop: 24,
    },
    confirmBtn: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: "center",
    },
    confirmBtnDisabled: {
      opacity: 0.4,
    },
    confirmBtnText: {
      color: "#fff",
      fontSize: 15,
      fontFamily: FONTS.secondary,
    },
  });
