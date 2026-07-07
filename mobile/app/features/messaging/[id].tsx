import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { ArrowLeft } from "lucide-react-native";

import { FONTS } from "@/config/fonts";
import { MessageBubble } from "@/components/messaging/MessageBubble";
import { MessageComposer } from "@/components/messaging/MessageComposer";
import {
  MessageThreadLoading,
  MessagingEmptyState,
} from "@/components/messaging";
import {
  isValidConversationId,
  useConversation,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
} from "@/hooks/api/messaging";
import { useAppSelector } from "@/store/hooks";
import { useMessagingSocket } from "@/components/providers/MessagingSocketProvider";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import { resolveAvatarUrl } from "@/hooks/api/auth";

interface Message {
  id: string;
  content: string;
  timestamp: Date;
  senderId: string;
  isOwn: boolean;
  isRead: boolean;
  attachment?: {
    type: "image" | "file";
    url: string;
    name?: string;
  };
}

const markReadCooldownByConversation = new Map<string, number>();
const MARK_READ_COOLDOWN_MS = 10_000;

export default function MessageThreadScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawConversationId = Array.isArray(params.id) ? params.id[0] : params.id;
  const conversationId = isValidConversationId(rawConversationId)
    ? rawConversationId
    : undefined;
  const isFocused = useIsFocused();
  const { joinConversation, leaveConversation } = useMessagingSocket();
  const { data: conversation, isLoading: isConversationLoading } =
    useConversation(conversationId ?? "", {
      enabled: isFocused,
    });
  const { data: messagesData = [], isLoading: isMessagesLoading } = useMessages(
    conversationId ?? "",
    {
      limit: "100",
    },
    { enabled: isFocused },
  );
  const currentUserId = useAppSelector((state) => state.auth.user?.id);
  const sendMessage = useSendMessage();
  const { mutate: markConversationRead } = useMarkConversationRead();
  const flatListRef = useRef<FlatList>(null);
  const markedConversationRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const participant = conversation?.participants[0];
  const participantDisplay = {
    id: participant?.id ?? "unknown",
    name: participant?.name || participant?.email || "Conversation",
    avatar: resolveAvatarUrl(participant?.avatarUrl) ?? null,
    isOnline: false,
  };
  const hasUnreadForCurrentUser =
    !!conversation &&
    ((conversation.unreadCount ?? 0) > 0 ||
      (Array.isArray(messagesData) &&
        messagesData.some(
          (message) => message.senderId !== currentUserId && !message.readAt,
        )));
  const isThreadLoading = isConversationLoading || isMessagesLoading;
  const isEmptyThread = messages.length === 0;

  useEffect(() => {
    if (!conversationId) return;
    joinConversation(conversationId);
    return () => {
      leaveConversation(conversationId);
    };
  }, [conversationId, joinConversation, leaveConversation]);

  useEffect(() => {
    if (!conversationId || !hasUnreadForCurrentUser) return;
    const now = Date.now();
    const lastMarkedAt =
      markReadCooldownByConversation.get(conversationId) ?? 0;
    if (now - lastMarkedAt < MARK_READ_COOLDOWN_MS) return;
    markReadCooldownByConversation.set(conversationId, now);
    if (markedConversationRef.current === conversationId) return;
    markedConversationRef.current = conversationId;
    markConversationRead(conversationId);
  }, [conversationId, hasUnreadForCurrentUser, markConversationRead]);

  useEffect(() => {
    const rows = Array.isArray(messagesData) ? messagesData : [];
    const mapped = rows.map((message) => ({
      id: message.id,
      content: message.content,
      timestamp: new Date(message.sentAt),
      senderId: message.senderId,
      isOwn: message.senderId === currentUserId,
      isRead: !!message.readAt,
    }));
    setMessages(mapped);
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: false });
    }, 100);
  }, [currentUserId, messagesData]);

  const handleSendMessage = async (content: string) => {
    if (!conversationId) return;
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      content,
      timestamp: new Date(),
      senderId: currentUserId ?? "me",
      isOwn: true,
      isRead: false,
    };

    setMessages((prev) => [...prev, newMessage]);
    await sendMessage.mutateAsync({ conversationId, content }).catch(() => {});

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={18} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.avatarWrapper}>
          {participantDisplay.avatar ? (
            <Image
              source={{ uri: participantDisplay.avatar }}
              style={styles.avatar}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarInitial}>
                {participantDisplay.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {participantDisplay.isOnline && <View style={styles.onlineDot} />}
        </View>

        <View style={styles.headerTextBlock}>
          <Text style={styles.participantName} numberOfLines={1}>
            {participantDisplay.name}
          </Text>
          <Text style={styles.participantStatus} numberOfLines={1}>
            {participantDisplay.isOnline ? "En ligne" : "Hors ligne"}
            {"  ·  Chiffré"}
          </Text>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 12}
      >
        {isThreadLoading ? (
          <MessageThreadLoading />
        ) : (
          <>
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <MessageBubble
                  id={item.id}
                  content={item.content}
                  timestamp={item.timestamp}
                  isOwn={item.isOwn}
                  senderName={item.isOwn ? undefined : participantDisplay.name}
                  senderAvatar={
                    item.isOwn
                      ? undefined
                      : (participantDisplay.avatar ?? undefined)
                  }
                  isRead={item.isRead}
                />
              )}
              contentContainerStyle={[
                styles.messagesList,
                isEmptyThread && styles.messagesListEmpty,
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              ListEmptyComponent={
                <MessagingEmptyState
                  title="Aucun message"
                  description="Envoyez le premier message pour commencer la conversation."
                />
              }
              onContentSizeChange={() =>
                flatListRef.current?.scrollToEnd({ animated: true })
              }
            />

            <MessageComposer onSend={handleSendMessage} />
          </>
        )}
      </KeyboardAvoidingView>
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
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.surfaceTertiary,
    },
    backButton: {
      padding: 6,
    },
    avatarWrapper: {
      position: "relative",
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
    },
    avatarPlaceholder: {
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarInitial: {
      fontFamily: FONTS.fredoka,
      fontSize: 13,
      fontWeight: "600",
      color: "white",
    },
    onlineDot: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 9,
      height: 9,
      borderRadius: 4.5,
      backgroundColor: "#10B981",
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    headerTextBlock: {
      flex: 1,
    },
    participantName: {
      fontFamily: FONTS.fredoka,
      fontSize: 14,
      color: colors.textPrimary,
      lineHeight: 18,
    },
    participantStatus: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 14,
    },

    // Content
    content: {
      flex: 1,
    },
    messagesList: {
      paddingVertical: 8,
      paddingHorizontal: 4,
    },
    messagesListEmpty: {
      flexGrow: 1,
      justifyContent: "center",
    },
  });
