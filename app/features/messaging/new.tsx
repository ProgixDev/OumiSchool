import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, Search } from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import {
  MessagingContact,
  useMessagingContacts,
  useStartConversation,
} from "@/hooks/api/messaging";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";

function titleForContact(contact: MessagingContact): string {
  return contact.name?.trim() || contact.email;
}

function subtitleForContact(contact: MessagingContact): string {
  const role = contact.role.toLowerCase();
  return `${role} • ${contact.email}`;
}

export default function NewConversationScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [query, setQuery] = useState("");
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const trimmedQuery = query.trim();

  const { data, isLoading } = useMessagingContacts(trimmedQuery || undefined);
  const startConversation = useStartConversation();
  const contacts = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const onSelect = async (contact: MessagingContact) => {
    if (pendingUserId) return;
    setPendingUserId(contact.id);
    try {
      const conversation = await startConversation.mutateAsync({
        participantIds: [contact.id],
      });
      router.replace(`/features/messaging/${conversation.id}`);
    } finally {
      setPendingUserId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Nouveau message</Text>
        <View style={styles.spacer} />
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un utilisateur..."
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const disabled =
              startConversation.isPending && pendingUserId !== item.id;
            return (
              <TouchableOpacity
                style={styles.contactRow}
                onPress={() => onSelect(item)}
                disabled={disabled}
                activeOpacity={0.7}
              >
                <View style={styles.contactAvatar}>
                  <Text style={styles.contactAvatarText}>
                    {titleForContact(item).charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.contactMeta}>
                  <Text style={styles.contactTitle} numberOfLines={1}>
                    {titleForContact(item)}
                  </Text>
                  <Text style={styles.contactSubtitle} numberOfLines={1}>
                    {subtitleForContact(item)}
                  </Text>
                </View>
                {pendingUserId === item.id && startConversation.isPending ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : null}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyTitle}>Aucun contact trouvé</Text>
              <Text style={styles.emptyText}>
                {trimmedQuery
                  ? "Essayez un autre nom ou e-mail."
                  : "Aucun contact disponible pour le moment."}
              </Text>
            </View>
          }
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
    header: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    title: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
    spacer: {
      width: 40,
    },
    searchContainer: {
      padding: 16,
      paddingBottom: 8,
    },
    searchBox: {
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 12,
      gap: 8,
      flexDirection: "row",
      alignItems: "center",
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.textPrimary,
    },
    listContent: {
      paddingHorizontal: 16,
      paddingBottom: 20,
      gap: 10,
    },
    contactRow: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    contactAvatar: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentLight,
    },
    contactAvatarText: {
      fontFamily: FONTS.fredoka,
      fontSize: 15,
      color: "#4F46E5",
    },
    contactMeta: {
      flex: 1,
      gap: 2,
    },
    contactTitle: {
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "600",
    },
    contactSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    centered: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      gap: 6,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
    },
    emptyText: {
      textAlign: "center",
      color: colors.textSecondary,
      fontSize: 13,
    },
  });
