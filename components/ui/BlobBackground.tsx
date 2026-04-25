import React, { useMemo, useEffect } from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
  interpolateColor,
} from "react-native-reanimated";
import { useTheme } from "@/hooks/use-theme";
import { useThemeTransition } from "@/components/providers/ThemeTransitionProvider";

const { width, height } = Dimensions.get("window");

export const BlobBackground = () => {
  const { colors, isDark } = useTheme();
  const { progress } = useThemeTransition();

  return (
    <View style={[styles.container]}>
      <Blob
        lightColor="#E0E7FF"
        darkColor="#312E81"
        progress={progress}
        size={width * 1.2}
        top={-height * 0.2}
        left={-width * 0.2}
        duration={15000}
      />
      <Blob
        lightColor="#EDE9FE"
        darkColor="#4C1D95"
        progress={progress}
        size={width * 1.5}
        bottom={-height * 0.3}
        right={-width * 0.4}
        duration={20000}
        delay={1000}
      />
      <Blob
        lightColor="#F1F5F9"
        darkColor="#1E1B4B"
        progress={progress}
        size={width}
        top={height * 0.3}
        right={-width * 0.2}
        duration={18000}
        delay={2000}
      />
    </View>
  );
};

const Blob = ({
  lightColor,
  darkColor,
  progress,
  size,
  top,
  left,
  bottom,
  right,
  duration,
  delay = 0,
}: any) => {
  const translationX = useSharedValue(0);
  const translationY = useSharedValue(0);
  const rotation = useSharedValue(0);

  useEffect(() => {
    translationX.value = withDelay(
      delay,
      withRepeat(
        withTiming(Math.random() * 50 - 25, {
          duration,
          easing: Easing.bezier(0.445, 0.05, 0.55, 0.95),
        }),
        -1,
        true,
      ),
    );
    translationY.value = withDelay(
      delay,
      withRepeat(
        withTiming(Math.random() * 50 - 25, {
          duration: duration * 1.2,
          easing: Easing.bezier(0.445, 0.05, 0.55, 0.95),
        }),
        -1,
        true,
      ),
    );
    rotation.value = withDelay(
      delay,
      withRepeat(
        withTiming(360, { duration: duration * 2, easing: Easing.linear }),
        -1,
        false,
      ),
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [lightColor, darkColor],
    ),
    opacity: interpolateColor(
      progress.value,
      [0, 1],
      [0.7, 0.3],
    ) as unknown as number, // Small hack for opacity interpolation
    transform: [
      { translateX: translationX.value },
      { translateY: translationY.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));

  // Re-adjust opacity interpolation properly
  const finalStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      progress.value,
      [0, 1],
      [lightColor, darkColor],
    );
    const opacity = progress.value * (0.3 - 0.7) + 0.7;

    return {
      backgroundColor,
      opacity,
      transform: [
        { translateX: translationX.value },
        { translateY: translationY.value },
        { rotate: `${rotation.value}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.blob,
        {
          width: size,
          height: size,
          top,
          left,
          bottom,
          right,
          borderRadius: size / 2,
        },
        finalStyle,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    zIndex: -1,
  },
  blob: {
    position: "absolute",
  },
});
