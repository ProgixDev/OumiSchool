import React, { createContext, useContext, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolateColor,
  useDerivedValue,
} from "react-native-reanimated";
import { Colors } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

const ThemeTransitionContext = createContext<{
  progress: Animated.SharedValue<number>;
} | null>(null);

export function ThemeTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeColorScheme } = useTheme();

  // 0 for light, 1 for dark
  const progress = useSharedValue(activeColorScheme === "dark" ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(activeColorScheme === "dark" ? 1 : 0, {
      duration: 500, // Smooth 500ms transition
    });
  }, [activeColorScheme]);

  const animatedStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [Colors.light.surface, Colors.dark.surface],
    );

    return {
      flex: 1,
      backgroundColor,
    };
  });

  return (
    <ThemeTransitionContext.Provider value={{ progress }}>
      <Animated.View style={animatedStyle}>{children}</Animated.View>
    </ThemeTransitionContext.Provider>
  );
}

export function useThemeTransition() {
  const context = useContext(ThemeTransitionContext);
  if (!context) {
    throw new Error(
      "useThemeTransition must be used within a ThemeTransitionProvider",
    );
  }
  return context;
}
