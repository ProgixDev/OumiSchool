import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Pressable,
  Alert,
} from "react-native";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetFlatList,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Sparkles,
  User,
  X,
  Ruler,
  FileText,
  Calculator,
  Globe,
  BookOpen,
  Beaker,
  TrendingUp,
  AlertCircle,
  Lightbulb,
  Clipboard,
  Edit,
  HelpCircle,
  Search,
  Menu,
  Plus,
} from "lucide-react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import {
  setChildContext,
  clearContext,
  addMessage,
  clearMessages,
  setIsTyping,
} from "@/store/slices/aiContextSlice";
import { getRoleBasedConfig, getIconForPrompt } from "@/utils/chatbotConfig";
import { useChildren } from "@/hooks/api/parent/hooks";
import { Child } from "@/hooks/api/parent/api";

import {
  TypingIndicator,
  MessageBubble,
  InputBar,
  SessionDrawer,
  type InputBarRef,
} from "@/components/ai-chat";
import { GeneratedPdfViewer } from "@/components/ai-chat/GeneratedPdfViewer";
import { QuickPrompt as QuickPromptType, AIChatMessage } from "@/types";
import { exportMessageToPdf } from "@/utils/exportMessagePdf";
import { useChatSessions, useDeleteChatSession } from "@/hooks/api/ai/hooks";
import { aiApi, ChatSession, streamChat } from "@/hooks/api/ai/api";

const iconComponents: Record<
  string,
  React.ComponentType<{ size?: number; color?: string }>
> = {
  Calculator,
  FileText,
  Beaker,
  BookOpen,
  TrendingUp,
  AlertCircle,
  Lightbulb,
  Clipboard,
  Edit,
  HelpCircle,
  Search,
  Ruler,
  Globe,
  User,
};

interface QuickPromptProps {
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  text: string;
  onPress: () => void;
}

const QuickPrompt: React.FC<QuickPromptProps> = ({ Icon, text, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.7}
    style={{
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: COLORS.neutral.white,
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: 12,
      gap: 6,
      boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
      borderWidth: 1,
      borderColor: COLORS.neutral[100],
    }}
  >
    <View style={{ marginBottom: 1 }}>
      <Icon size={15} color={COLORS.purple.DEFAULT} />
    </View>
    <Text
      style={{
        fontFamily: FONTS.secondary,
        fontSize: 12,
        color: COLORS.secondary[700],
        fontWeight: "500",
      }}
    >
      {text}
    </Text>
  </TouchableOpacity>
);

interface ChildSelectorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChild: (childId: string) => void;
}

const ChildSelectorSheet: React.FC<ChildSelectorSheetProps> = ({
  isOpen,
  onClose,
  onSelectChild,
}) => {
  const { data: children = [] } = useChildren({ enabled: true });
  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["70%"], []);

  useEffect(() => {
    if (isOpen) {
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen]);

  const handleSheetChange = useCallback(
    (index: number) => {
      if (index === -1) {
        onClose();
      }
    },
    [onClose],
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
      />
    ),
    [],
  );

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose
      onChange={handleSheetChange}
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: COLORS.neutral.white,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      }}
      handleIndicatorStyle={{
        backgroundColor: COLORS.neutral[300],
        width: 40,
        height: 4,
        borderRadius: 2,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          padding: 20,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.neutral[100],
        }}
      >
        <Text
          style={{
            fontFamily: FONTS.fredoka,
            fontSize: 20,
            color: COLORS.secondary[900],
          }}
        >
          Sélectionner un enfant
        </Text>
        <Pressable
          onPress={onClose}
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: COLORS.neutral[100],
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <X size={24} color={COLORS.secondary[700]} />
        </Pressable>
      </View>
      <BottomSheetFlatList<Child>
        data={children}
        keyExtractor={(item: Child) => item.id}
        renderItem={({ item }: { item: Child }) => (
          <TouchableOpacity
            onPress={() => {
              onSelectChild(item.id);
              onClose();
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: COLORS.neutral[100],
            }}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 14,
                backgroundColor: COLORS.purple.DEFAULT + "20",
              }}
            >
              <User size={20} color={COLORS.purple.DEFAULT} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                selectable
                style={{
                  fontFamily: FONTS.fredoka,
                  fontSize: 17,
                  color: COLORS.secondary[900],
                  marginBottom: 4,
                }}
              >
                {item.name}
              </Text>
              <Text
                style={{
                  fontFamily: FONTS.secondary,
                  fontSize: 14,
                  color: COLORS.secondary[500],
                }}
              >
                {item.grade}
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: COLORS.purple.DEFAULT,
              }}
            >
              <Text
                style={{
                  fontFamily: FONTS.secondary,
                  fontSize: 13,
                  fontWeight: "600",
                  color: COLORS.purple.DEFAULT,
                }}
              >
                Choisir
              </Text>
            </View>
          </TouchableOpacity>
        )}
        contentContainerStyle={
          children.length === 0
            ? { flex: 1, justifyContent: "center" }
            : { paddingBottom: 32 }
        }
        ListEmptyComponent={
          <View style={{ alignItems: "center", paddingVertical: 48 }}>
            <User size={48} color={COLORS.neutral[300]} />
            <Text
              selectable
              style={{
                fontFamily: FONTS.fredoka,
                fontSize: 18,
                color: COLORS.secondary[600],
                marginTop: 16,
              }}
            >
              Aucun enfant enregistré
            </Text>
            <Text
              style={{
                fontFamily: FONTS.secondary,
                fontSize: 14,
                color: COLORS.secondary[400],
                marginTop: 4,
              }}
            >
              Ajoutez un enfant pour commencer
            </Text>
          </View>
        }
      />
    </BottomSheet>
  );
};

export default function AICoachScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const scrollViewRef = useRef<ScrollView>(null);

  const user = useAppSelector((state) => state.auth.user);
  const isParent = user?.role === "parent";
  const { data: children = [] } = useChildren({ enabled: isParent });
  const context = useAppSelector((state) => state.aiContext.context);
  const messagesFromStore = useAppSelector((state) => state.aiContext.messages);
  const isTypingFromStore = useAppSelector((state) => state.aiContext.isTyping);

  const [inputText, setInputText] = useState("");
  const [activePromptPlaceholder, setActivePromptPlaceholder] = useState<
    string | undefined
  >();
  const [pendingPrompt, setPendingPrompt] = useState<QuickPromptType | null>(
    null,
  );
  const inputBarRef = useRef<InputBarRef>(null);
  const [showChildSelector, setShowChildSelector] = useState(false);
  const [currentRole, setCurrentRole] = useState<string | undefined>(
    user?.role,
  );
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(
    user?.id,
  );
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [streamingContent, setStreamingContent] = useState("");
  const [showSessionDrawer, setShowSessionDrawer] = useState(false);
  const [pdfViewerUri, setPdfViewerUri] = useState<string | null>(null);
  const isGeneratingPdfRef = useRef(false);
  const abortRef = useRef<{ abort: () => void } | null>(null);

  const roleConfig = getRoleBasedConfig(user?.role || "child");
  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    refetch: refetchSessions,
  } = useChatSessions(user?.role || "child");
  const deleteSession = useDeleteChatSession();

  useEffect(() => {
    const roleChanged = currentRole !== user?.role;
    const userChanged = currentUserId !== user?.id;

    if (messagesFromStore.length === 0 || roleChanged || userChanged) {
      if ((roleChanged || userChanged) && currentRole !== undefined) {
        dispatch(clearContext());
        setSessionId(undefined);
      }

      setCurrentRole(user?.role);
      setCurrentUserId(user?.id);

      dispatch(clearMessages());
    }
  }, [
    user?.role,
    user?.id,
    currentRole,
    currentUserId,
    dispatch,
    messagesFromStore.length,
  ]);

  useEffect(() => {
    if (user?.role === "child" && user.id && !context.childId) {
      dispatch(
        setChildContext({
          childId: user.id,
          childData: {
            id: user.id,
            name: user.name || "Enfant",
          },
        }),
      );
    }
  }, [user, context.childId, dispatch]);

  const messages = messagesFromStore;
  const isTyping = isTypingFromStore;

  const getMode = () => {
    switch (user?.role) {
      case "parent":
        return "parent";
      case "tutor":
        return "tutor";
      default:
        return "child";
    }
  };

  const getGradientColors = (): [string, string, ...string[]] => {
    switch (user?.role) {
      case "parent":
        return ["#8B5CF6", "#6366F1"];
      case "tutor":
        return ["#10B981", "#059669"];
      default:
        return ["#F59E0B", "#D97706"];
    }
  };

  const handleSendMessage = useCallback(
    async (text?: string) => {
      const messageText = text || inputText.trim();
      if (!messageText) return;

      if (process.env.EXPO_OS === "ios") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      const userMessage: AIChatMessage = {
        id: `${Date.now()}`,
        type: "user",
        content: messageText,
        timestamp: new Date().toISOString(),
      };
      dispatch(addMessage(userMessage));
      setInputText("");
      setActivePromptPlaceholder(undefined);
      dispatch(setIsTyping(true));
      setStreamingContent("");

      // Call real backend with streaming
      const chatInput = {
        sessionId,
        message: messageText,
        role: user?.role || "child",
        context: context.childId ? { childId: context.childId } : undefined,
      };

      let accumulated = "";

      abortRef.current = await streamChat(
        chatInput,
        // onChunk - accumulate streaming text
        (chunk) => {
          accumulated += chunk;
          setStreamingContent(accumulated);
        },
        // onDone
        (result) => {
          // Save session ID for follow-up messages
          setSessionId(result.sessionId);

          // Add complete AI message to store
          const aiMessage: AIChatMessage = {
            id: `${Date.now() + 1}`,
            type: "ai",
            content: result.fullMessage,
            timestamp: new Date().toISOString(),
          };
          dispatch(addMessage(aiMessage));
          dispatch(setIsTyping(false));
          setStreamingContent("");

          if (process.env.EXPO_OS === "ios") {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        },
        // onError
        (error) => {
          const errorMessage: AIChatMessage = {
            id: `${Date.now() + 1}`,
            type: "ai",
            content: `Désolé, une erreur est survenue: ${error}. Veuillez réessayer.`,
            timestamp: new Date().toISOString(),
          };
          dispatch(addMessage(errorMessage));
          dispatch(setIsTyping(false));
          setStreamingContent("");
        },
      );
    },
    [inputText, sessionId, user?.role, context.childId, dispatch],
  );

  const handleSelectChild = (childId: string) => {
    const selectedChild = children.find((c) => c.id === childId);
    if (selectedChild) {
      dispatch(
        setChildContext({
          childId: selectedChild.id,
          childData: selectedChild,
        }),
      );

      // Reset session when child context changes
      setSessionId(undefined);

      if (pendingPrompt) {
        applyPromptToInput(pendingPrompt, selectedChild.name ?? "");
        setPendingPrompt(null);
      }
    }
  };

  const applyPromptToInput = (prompt: QuickPromptType, childName: string) => {
    const template = prompt.template ?? prompt.text;
    setInputText(template.replace("{childName}", childName));
    setActivePromptPlaceholder(prompt.placeholder);
    setTimeout(() => inputBarRef.current?.focus(), 100);
  };

  const handleQuickPrompt = (prompt: QuickPromptType) => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    if (prompt.requiresContext && user?.role === "parent" && !context.childId) {
      setPendingPrompt(prompt);
      setShowChildSelector(true);
      return;
    }

    applyPromptToInput(prompt, context.childData?.name ?? "");
  };

  const handleExportPdf = async (message: AIChatMessage) => {
    if (isGeneratingPdfRef.current) return;
    isGeneratingPdfRef.current = true;
    try {
      const uri = await exportMessageToPdf({
        messageContent: message.content,
        childName: context.childData?.name,
      });
      setPdfViewerUri(uri);
    } catch (error) {
      console.error("[pdf export]", error);
      Alert.alert("Erreur", "Impossible de générer le PDF.");
    } finally {
      isGeneratingPdfRef.current = false;
    }
  };

  const handleClearContext = () => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    dispatch(clearContext());
    setSessionId(undefined);
  };

  const handleNewChat = () => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    abortRef.current?.abort();
    setSessionId(undefined);
    dispatch(clearMessages());
    setStreamingContent("");
    setShowSessionDrawer(false);
  };

  const handleSelectSession = async (session: ChatSession) => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setShowSessionDrawer(false);
    abortRef.current?.abort();

    // Load session messages
    setSessionId(session.id);
    dispatch(clearMessages());
    setStreamingContent("");

    try {
      const detail = await aiApi.getSession(session.id);
      for (const msg of detail.messages) {
        dispatch(
          addMessage({
            id: msg.id,
            type: msg.role === "user" ? "user" : "ai",
            content: msg.content,
            timestamp: msg.createdAt,
          }),
        );
      }
    } catch {
      // Session may have been deleted, refresh list
      refetchSessions();
    }
  };

  const handleDeleteSession = (id: string) => {
    deleteSession.mutate(id);
    if (sessionId === id) {
      handleNewChat();
    }
  };

  // Cleanup abort controller on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages, streamingContent]);

  const getHeaderTitle = () => {
    switch (user?.role) {
      case "parent":
        return "Assistant Parental";
      case "tutor":
        return "Assistant Pédagogique";
      default:
        return "Assistant d'Apprentissage";
    }
  };

  const getRoleBadgeText = () => {
    switch (user?.role) {
      case "parent":
        return "PARENT";
      case "tutor":
        return "TUTEUR";
      default:
        return "ÉLÈVE";
    }
  };

  const gradientColors = getGradientColors();
  const mode = getMode();

  return (
    <>
      <View
        style={{
          flex: 1,
          backgroundColor: "#0F172A",
          paddingTop: insets.top,
        }}
      >
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              gap: 10,
            }}
          >
            <TouchableOpacity
              onPress={() => {
                if (process.env.EXPO_OS === "ios") {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                abortRef.current?.abort();
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/(tabs)");
                }
              }}
              style={{ padding: 4 }}
            >
              <ArrowLeft size={20} color={COLORS.neutral.white} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                if (process.env.EXPO_OS === "ios") {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                refetchSessions();
                setShowSessionDrawer(true);
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: "rgba(255,255,255,0.25)",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Menu size={16} color="white" />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <Text
                  style={{
                    fontFamily: FONTS.fredoka,
                    fontSize: 15,
                    color: COLORS.neutral.white,
                  }}
                  numberOfLines={1}
                >
                  {getHeaderTitle()}
                </Text>
                <View
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 1,
                    borderRadius: 6,
                    backgroundColor: "rgba(255,255,255,0.25)",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONTS.secondary,
                      fontSize: 9,
                      fontWeight: "700",
                      color: COLORS.neutral.white,
                      letterSpacing: 0.5,
                    }}
                  >
                    {getRoleBadgeText()}
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  fontFamily: FONTS.secondary,
                  fontSize: 11,
                  color: "rgba(255,255,255,0.8)",
                  marginTop: 1,
                }}
                numberOfLines={1}
              >
                {context.childId && context.childData
                  ? `Contexte: ${context.childData.name}`
                  : "En ligne"}
              </Text>
            </View>

            {user?.role === "parent" && (
              <TouchableOpacity
                onPress={() =>
                  context.childId
                    ? handleClearContext()
                    : setShowChildSelector(true)
                }
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: "rgba(255,255,255,0.2)",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                {context.childId ? (
                  <X size={16} color={COLORS.neutral.white} />
                ) : (
                  <User size={16} color={COLORS.neutral.white} />
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleNewChat}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: "rgba(255,255,255,0.2)",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Plus size={16} color={COLORS.neutral.white} />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <KeyboardAvoidingView
          behavior="padding"
          style={{ flex: 1 }}
          keyboardVerticalOffset={-insets.bottom}
        >
          <ScrollView
            ref={scrollViewRef}
            style={{ flex: 1 }}
            contentContainerStyle={{
              padding: 10,
              paddingBottom: 6,
              gap: 6,
              backgroundColor: "#0F172A",
            }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="automatic"
          >
            {messages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                delay={index * 50}
                onExportPdf={
                  message.type === "ai" ? handleExportPdf : undefined
                }
              />
            ))}

            {/* Show streaming content as it arrives */}
            {isTyping && streamingContent ? (
              <Animated.View entering={FadeInDown.duration(200)}>
                <MessageBubble
                  message={{
                    id: "streaming",
                    type: "ai",
                    content: streamingContent,
                    timestamp: new Date().toISOString(),
                  }}
                  delay={0}
                />
              </Animated.View>
            ) : isTyping ? (
              <Animated.View
                entering={FadeInDown.duration(300)}
                style={{ marginBottom: 8, marginLeft: 32 }}
              >
                <TypingIndicator size="large" />
              </Animated.View>
            ) : null}

            {messages.length <= 1 && !isTyping && (
              <Animated.View
                entering={FadeInUp.delay(200).duration(600)}
                style={{
                  backgroundColor: COLORS.neutral.white,
                  borderRadius: 16,
                  padding: 14,
                  marginTop: 8,
                  marginBottom: 8,
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
                  borderWidth: 1,
                  borderColor: COLORS.primary[100],
                  borderCurve: "continuous",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    marginBottom: 10,
                  }}
                >
                  <Sparkles size={16} color={COLORS.purple.DEFAULT} />
                  <Text
                    style={{
                      fontFamily: FONTS.fredoka,
                      fontSize: 15,
                      color: COLORS.secondary[900],
                    }}
                  >
                    {user?.role === "parent"
                      ? "Ce que je peux faire pour vous"
                      : user?.role === "tutor"
                        ? "Outils à votre disposition"
                        : "Je peux t'aider avec"}
                  </Text>
                </View>
                <View style={{ gap: 6 }}>
                  {user?.role === "parent" ? (
                    <>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Analyser les performances de vos enfants
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Identifier forces et faiblesses
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Recommandations personnalisées
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Suivre la progression mensuelle
                      </Text>
                      <View
                        style={{
                          marginTop: 6,
                          backgroundColor: COLORS.primary[50],
                          padding: 10,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          selectable
                          style={{
                            fontFamily: FONTS.secondary,
                            fontSize: 13,
                            color: COLORS.primary.DEFAULT,
                            fontStyle: "italic",
                          }}
                        >
                          Sélectionnez un enfant pour commencer
                        </Text>
                      </View>
                    </>
                  ) : user?.role === "tutor" ? (
                    <>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Créer des plans de leçons
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Générer des exercices variés
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Concevoir des quiz et évaluations
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Trouver des ressources pédagogiques
                      </Text>
                      <View
                        style={{
                          marginTop: 6,
                          backgroundColor: COLORS.primary[50],
                          padding: 10,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          selectable
                          style={{
                            fontFamily: FONTS.secondary,
                            fontSize: 13,
                            color: COLORS.primary.DEFAULT,
                            fontStyle: "italic",
                          }}
                        >
                          Spécifiez le niveau et la matière
                        </Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Expliquer les concepts difficiles
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Aide pour tes devoirs
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Répondre à tes questions
                      </Text>
                      <Text
                        selectable
                        style={{
                          fontFamily: FONTS.secondary,
                          fontSize: 13,
                          color: COLORS.secondary[700],
                          lineHeight: 18,
                        }}
                      >
                        {"\u2713"} Toutes les matières
                      </Text>
                      <View
                        style={{
                          marginTop: 6,
                          backgroundColor: COLORS.primary[50],
                          padding: 10,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          selectable
                          style={{
                            fontFamily: FONTS.secondary,
                            fontSize: 13,
                            color: COLORS.primary.DEFAULT,
                            fontStyle: "italic",
                          }}
                        >
                          Pose-moi n&apos;importe quelle question
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              </Animated.View>
            )}

            {messages.length <= 2 && !isTyping && (
              <Animated.View
                entering={FadeInUp.delay(400).duration(600)}
                style={{ marginTop: 8 }}
              >
                {isParent ? (
                  <>
                    <Text
                      style={{
                        fontFamily: FONTS.secondary,
                        fontSize: 12,
                        color: COLORS.secondary[500],
                        marginBottom: 8,
                        fontWeight: "600",
                      }}
                    >
                      Suivi des performances
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 6,
                      }}
                    >
                      {roleConfig.quickPrompts
                        .filter((p) => p.requiresContext)
                        .map((prompt) => {
                          const IconComponent =
                            iconComponents[getIconForPrompt(prompt.icon)] ||
                            Sparkles;
                          return (
                            <QuickPrompt
                              key={prompt.id}
                              Icon={IconComponent}
                              text={prompt.text}
                              onPress={() => handleQuickPrompt(prompt)}
                            />
                          );
                        })}
                    </View>
                    <Text
                      style={{
                        fontFamily: FONTS.secondary,
                        fontSize: 12,
                        color: COLORS.secondary[500],
                        marginBottom: 8,
                        marginTop: 12,
                        fontWeight: "600",
                      }}
                    >
                      Création de contenu
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 6,
                      }}
                    >
                      {roleConfig.quickPrompts
                        .filter((p) => !p.requiresContext)
                        .map((prompt) => {
                          const IconComponent =
                            iconComponents[getIconForPrompt(prompt.icon)] ||
                            Sparkles;
                          return (
                            <QuickPrompt
                              key={prompt.id}
                              Icon={IconComponent}
                              text={prompt.text}
                              onPress={() => handleQuickPrompt(prompt)}
                            />
                          );
                        })}
                    </View>
                  </>
                ) : (
                  <>
                    <Text
                      style={{
                        fontFamily: FONTS.secondary,
                        fontSize: 12,
                        color: COLORS.secondary[500],
                        marginBottom: 8,
                        fontWeight: "600",
                      }}
                    >
                      Suggestions rapides
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 6,
                      }}
                    >
                      {roleConfig.quickPrompts.map((prompt) => {
                        const IconComponent =
                          iconComponents[getIconForPrompt(prompt.icon)] ||
                          Sparkles;
                        return (
                          <QuickPrompt
                            key={prompt.id}
                            Icon={IconComponent}
                            text={prompt.text}
                            onPress={() => handleQuickPrompt(prompt)}
                          />
                        );
                      })}
                    </View>
                  </>
                )}
              </Animated.View>
            )}
          </ScrollView>

          <InputBar
            ref={inputBarRef}
            value={inputText}
            onChangeText={(text) => {
              setInputText(text);
              if (!text) setActivePromptPlaceholder(undefined);
            }}
            onSend={() => handleSendMessage()}
            placeholder={
              activePromptPlaceholder ??
              (user?.role === "parent"
                ? context.childId
                  ? "Posez votre question..."
                  : "Choisir un enfant..."
                : user?.role === "tutor"
                  ? "Créez du contenu pédagogique..."
                  : "Pose ta question...")
            }
            disabled={
              isTyping || (user?.role === "parent" ? !context.childId : false)
            }
            showContextBanner={user?.role === "parent" && !context.childId}
            contextBannerText="Sélectionnez un enfant pour poser des questions"
            onContextBannerPress={() => setShowChildSelector(true)}
            mode={mode}
          />
          <View
            style={{
              height: insets.bottom,
              backgroundColor: "rgba(15, 23, 42, 0.98)",
            }}
          />
        </KeyboardAvoidingView>
      </View>
      {isParent && (
        <ChildSelectorSheet
          isOpen={showChildSelector}
          onClose={() => setShowChildSelector(false)}
          onSelectChild={handleSelectChild}
        />
      )}
      <SessionDrawer
        visible={showSessionDrawer}
        onClose={() => setShowSessionDrawer(false)}
        sessions={sessions}
        isLoading={sessionsLoading}
        activeSessionId={sessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        gradientColors={gradientColors}
      />
      {pdfViewerUri && (
        <GeneratedPdfViewer
          visible
          uri={pdfViewerUri}
          title="Réponse IA — OumiSchool"
          onClose={() => setPdfViewerUri(null)}
        />
      )}
    </>
  );
}
