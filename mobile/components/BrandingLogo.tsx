import React from "react";
import { View, StyleSheet, Image } from "react-native";
import { ASSETS } from "@/config/assets";
import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { ThemedText } from "./themed-text";

export function BrandingLogo({
  size = 80,
  showName = true,
}: {
  size?: number;
  showName?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, !showName && { gap: 0 }]}>
      <Image
        source={ASSETS.icon}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      {showName && (
        <ThemedText
          style={[
            styles.text,
            {
              fontSize: size * 0.3,
              color: colors.textPrimary,
              fontWeight: "700",
            },
          ]}
        >
          Oumi&apos;School
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  text: {
    fontFamily: FONTS.fredoka,
    fontWeight: "700",
    textAlign: "center",
  },
});
