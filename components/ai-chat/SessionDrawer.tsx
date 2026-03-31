import React, { useCallback, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Pressable,
  ActivityIndicator,
  Dimensions,
  StyleSheet,
} from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Reanimated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import { MessageSquare, X, Plus, Trash2, Clock } from "lucide-react-native";
import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { ChatSession } from "@/hooks/api/ai/api";

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffMins < 1) return "maintenant";
  if (diffMins < 60) return `il y a ${diffMins}min`;
  if (diffHours < 24) return `il y a ${diffHours}h`;
  if (diffDays < 7) return `il y a ${diffDays}j`;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function DeleteAction({
  sessionId,
  drag,
  onDelete,
}: {
  sessionId: string;
  drag: SharedValue<number>;
  onDelete: (id: string) => void;
}) {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale:
          drag.value < -80
            ? 1
            : drag.value > 0
              ? 0.5
              : 0.5 + (0.5 * Math.abs(drag.value)) / 80,
      },
    ],
  }));

  return (
    <Reanimated.View
      style={[
        {
          width: 72,
          justifyContent: "center",
          alignItems: "center",
        },
        animatedStyle,
      ]}
    >
      <TouchableOpacity
        onPress={() => onDelete(sessionId)}
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          backgroundColor: "#EF4444",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Trash2 size={20} color="white" />
      </TouchableOpacity>
    </Reanimated.View>
  );
}

interface SessionDrawerProps {
  visible: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  isLoading: boolean;
  activeSessionId?: string;
  onSelectSession: (session: ChatSession) => void;
  onNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
  gradientColors: [string, string, ...string[]];
}

export const SessionDrawer: React.FC<SessionDrawerProps> = ({
  visible,
  onClose,
  sessions,
  isLoading,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  gradientColors,
}) => {
  const RightAction = useCallback(
    ({ sessionId, drag }: { sessionId: string; drag: SharedValue<number> }) => (
      <DeleteAction
        sessionId={sessionId}
        drag={drag}
        onDelete={onDeleteSession}
      />
    ),
    [onDeleteSession],
  );

  const renderSession = useCallback(
    ({ item }: { item: ChatSession }) => {
      const isActive = item.id === activeSessionId;

      return (
        <ReanimatedSwipeable
          renderRightActions={(_progress, drag) => (
            <RightAction sessionId={item.id} drag={drag} />
          )}
          overshootRight={false}
          friction={2}
        >
          <TouchableOpacity
            onPress={() => onSelectSession(item)}
            activeOpacity={0.7}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 12,
              paddingHorizontal: 16,
              gap: 12,
              backgroundColor: isActive
                ? `${gradientColors[0]}15`
                : COLORS.neutral.white,
              borderLeftWidth: isActive ? 3 : 0,
              borderLeftColor: gradientColors[0],
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: isActive
                  ? `${gradientColors[0]}20`
                  : COLORS.neutral[100],
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <MessageSquare
                size={16}
                color={isActive ? gradientColors[0] : COLORS.secondary[400]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: FONTS.secondary,
                  fontSize: 14,
                  fontWeight: isActive ? "600" : "500",
                  color: isActive
                    ? COLORS.secondary[900]
                    : COLORS.secondary[700],
                }}
              >
                {item.title || "Nouvelle conversation"}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  marginTop: 2,
                }}
              >
                <Clock size={10} color={COLORS.secondary[400]} />
                <Text
                  style={{
                    fontFamily: FONTS.secondary,
                    fontSize: 11,
                    color: COLORS.secondary[400],
                  }}
                >
                  {formatRelativeDate(item.lastMessageAt || item.createdAt)}
                </Text>
                {item.messageCount > 0 && (
                  <Text
                    style={{
                      fontFamily: FONTS.secondary,
                      fontSize: 11,
                      color: COLORS.secondary[400],
                      marginLeft: 4,
                    }}
                  >
                    {item.messageCount} msg
                  </Text>
                )}
              </View>
            </View>
          </TouchableOpacity>
        </ReanimatedSwipeable>
      );
    },
    [activeSessionId, gradientColors, onSelectSession, RightAction],
  );

  const DRAWER_WIDTH = Math.min(Dimensions.get("window").width * 0.8, 320);
  const translateX = useSharedValue(-DRAWER_WIDTH);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateX.value = withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
      backdropOpacity.value = withTiming(1, { duration: 280 });
    } else {
      translateX.value = withTiming(-DRAWER_WIDTH, {
        duration: 240,
        easing: Easing.in(Easing.cubic),
      });
      backdropOpacity.value = withTiming(0, { duration: 240 });
    }
  }, [visible, translateX, backdropOpacity, DRAWER_WIDTH]);

  const handleClose = useCallback(() => {
    translateX.value = withTiming(
      -DRAWER_WIDTH,
      { duration: 240, easing: Easing.in(Easing.cubic) },
      () => runOnJS(onClose)(),
    );
    backdropOpacity.value = withTiming(0, { duration: 240 });
  }, [translateX, backdropOpacity, DRAWER_WIDTH, onClose]);

  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!visible && translateX.value <= -DRAWER_WIDTH + 1) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Reanimated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "rgba(0,0,0,0.4)" },
          backdropStyle,
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
      </Reanimated.View>

      <Reanimated.View
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: DRAWER_WIDTH,
            backgroundColor: COLORS.neutral.white,
            borderTopRightRadius: 20,
            borderBottomRightRadius: 20,
            overflow: "hidden",
          },
          drawerStyle,
        ]}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingTop: 56,
            paddingBottom: 12,
            backgroundColor: gradientColors[0],
          }}
        >
          <Text
            style={{
              fontFamily: FONTS.fredoka,
              fontSize: 18,
              color: COLORS.neutral.white,
            }}
          >
            Conversations
          </Text>
          <TouchableOpacity
            onPress={handleClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: "rgba(255,255,255,0.2)",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <X size={16} color={COLORS.neutral.white} />
          </TouchableOpacity>
        </View>

        {/* New chat button */}
        <TouchableOpacity
          onPress={onNewChat}
          activeOpacity={0.7}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            margin: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: gradientColors[0],
            borderStyle: "dashed",
          }}
        >
          <Plus size={18} color={gradientColors[0]} />
          <Text
            style={{
              fontFamily: FONTS.secondary,
              fontSize: 14,
              fontWeight: "600",
              color: gradientColors[0],
            }}
          >
            Nouvelle conversation
          </Text>
        </TouchableOpacity>

        {/* Session list */}
        {isLoading ? (
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <ActivityIndicator size="small" color={gradientColors[0]} />
          </View>
        ) : sessions.length === 0 ? (
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              padding: 24,
            }}
          >
            <MessageSquare size={32} color={COLORS.secondary[300]} />
            <Text
              style={{
                fontFamily: FONTS.secondary,
                fontSize: 14,
                color: COLORS.secondary[400],
                textAlign: "center",
                marginTop: 12,
              }}
            >
              Aucune conversation{"\n"}Commencez par envoyer un message
            </Text>
          </View>
        ) : (
          <FlatList
            data={sessions}
            keyExtractor={(item) => item.id}
            renderItem={renderSession}
            contentContainerStyle={{ paddingBottom: 24 }}
            ItemSeparatorComponent={() => (
              <View
                style={{
                  height: 1,
                  backgroundColor: COLORS.neutral[100],
                  marginLeft: 64,
                }}
              />
            )}
          />
        )}
      </Reanimated.View>
    </View>
  );
};
