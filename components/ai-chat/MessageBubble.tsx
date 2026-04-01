import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
} from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import {
  Sparkles,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Check,
  CheckCheck,
  FileDown,
} from "lucide-react-native";
import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { AIChatMessage } from "@/types";
import { ContentRenderer, parseMessageContent } from "@/utils/messageParser";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface MessageBubbleProps {
  message: AIChatMessage;
  delay: number;
  onExportPdf?: (message: AIChatMessage) => void | Promise<void>;
}

export function MessageBubble({
  message,
  delay,
  onExportPdf,
}: MessageBubbleProps) {
  const isUser = message.type === "user";
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState<"up" | "down" | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSpring(0.98, {}, () => {
      scale.value = withSpring(1);
    });
  };

  const handleCopy = async () => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    try {
      await Clipboard.setStringAsync(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable — no feedback
    }
  };

  const handleLike = (type: "up" | "down") => {
    if (process.env.EXPO_OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setLiked(liked === type ? null : type);
  };

  const parsedContent = !isUser ? parseMessageContent(message.content) : null;

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).duration(400)}
      style={[
        {
          flexDirection: "row",
          marginBottom: 4,
          alignItems: "flex-end",
        },
        isUser
          ? { justifyContent: "flex-end" }
          : { justifyContent: "flex-start" },
      ]}
    >
      {!isUser && (
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: "rgba(139, 92, 246, 0.2)",
            justifyContent: "center",
            alignItems: "center",
            marginRight: 6,
          }}
        >
          <Sparkles size={14} color="#A78BFA" />
        </View>
      )}
      <AnimatedPressable onPress={handlePress} style={animatedStyle}>
        <View
          style={[
            {
              maxWidth: "82%",
              borderRadius: 16,
              padding: 10,
            },
            isUser
              ? {
                  backgroundColor: COLORS.primary.DEFAULT,
                  borderBottomRightRadius: 6,
                }
              : {
                  backgroundColor: "rgba(30, 41, 59, 0.95)",
                  borderBottomLeftRadius: 6,
                  boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
                },
          ]}
        >
          {isUser ? (
            <Text
              selectable
              style={{
                fontFamily: FONTS.secondary,
                fontSize: 14,
                lineHeight: 20,
                color: "white",
              }}
            >
              {message.content}
            </Text>
          ) : parsedContent ? (
            <ContentRenderer content={parsedContent} isDark />
          ) : null}

          {!isUser && (
            <View
              style={{
                flexDirection: "row",
                marginTop: 8,
                gap: 6,
                paddingTop: 8,
                borderTopWidth: 1,
                borderTopColor: "rgba(255,255,255,0.1)",
              }}
            >
              <TouchableOpacity
                onPress={handleCopy}
                style={[
                  {
                    padding: 6,
                    borderRadius: 8,
                    backgroundColor: "rgba(255,255,255,0.08)",
                  },
                  copied && { backgroundColor: "rgba(139, 92, 246, 0.2)" },
                ]}
              >
                {copied ? (
                  <Check size={15} color="#A78BFA" />
                ) : (
                  <Copy size={15} color="#94A3B8" />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleLike("up")}
                style={[
                  {
                    padding: 6,
                    borderRadius: 8,
                    backgroundColor: "rgba(255,255,255,0.08)",
                  },
                  liked === "up" && {
                    backgroundColor: "rgba(34, 197, 94, 0.2)",
                  },
                ]}
              >
                <ThumbsUp
                  size={15}
                  color={liked === "up" ? "#22C55E" : "#94A3B8"}
                  fill={liked === "up" ? "#22C55E" : "transparent"}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleLike("down")}
                style={[
                  {
                    padding: 6,
                    borderRadius: 8,
                    backgroundColor: "rgba(255,255,255,0.08)",
                  },
                  liked === "down" && {
                    backgroundColor: "rgba(239, 68, 68, 0.2)",
                  },
                ]}
              >
                <ThumbsDown
                  size={15}
                  color={liked === "down" ? "#EF4444" : "#94A3B8"}
                  fill={liked === "down" ? "#EF4444" : "transparent"}
                />
              </TouchableOpacity>
              {onExportPdf && (
                <TouchableOpacity
                  onPress={async () => {
                    if (isExporting) return;
                    setIsExporting(true);
                    try {
                      await onExportPdf(message);
                    } finally {
                      setIsExporting(false);
                    }
                  }}
                  disabled={isExporting}
                  style={{
                    padding: 6,
                    borderRadius: 8,
                    backgroundColor: isExporting
                      ? "rgba(139, 92, 246, 0.2)"
                      : "rgba(255,255,255,0.08)",
                  }}
                >
                  {isExporting ? (
                    <ActivityIndicator size={15} color="#A78BFA" />
                  ) : (
                    <FileDown size={15} color="#94A3B8" />
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </AnimatedPressable>

      {isUser && (
        <View style={{ marginLeft: 4, marginBottom: 2, alignSelf: "flex-end" }}>
          <CheckCheck size={14} color="rgba(255,255,255,0.6)" />
        </View>
      )}
    </Animated.View>
  );
}
