import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import Animated, {
  FadeOutUp,
  FadeInUp,
  Layout,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  interpolate,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Sparkles,
  Target,
  Rocket,
  Users,
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  LayoutDashboard,
} from "lucide-react-native";
import LottieView from "lottie-react-native";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { ASSETS } from "@/config/assets";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { BrandingLogo } from "@/components/BrandingLogo";
import { useTheme } from "@/hooks/use-theme";
import { markOnboardingCompleted } from "@/utils/onboarding";

const { width, height } = Dimensions.get("window");

interface OnboardingStep {
  title: string;
  subtitle: string;
  lottie: any;
  icon: any;
  color: string;
}

const UNIFIED_FLOW: OnboardingStep[] = [
  {
    title: "Bienvenue sur Oumi'School",
    subtitle:
      "L'excellence académique à portée de main, pour chaque enfant, partout.",
    lottie: ASSETS.onlineClassroom,
    icon: Sparkles,
    color: COLORS.primary.DEFAULT,
  },
  {
    title: "Suivi Intelligent",
    subtitle:
      "Visualisez les progrès en temps réel avec nos tableaux de bord pédagogiques.",
    lottie: ASSETS.girlWithLaptop,
    icon: LayoutDashboard,
    color: COLORS.purple.DEFAULT,
  },
  {
    title: "Coach IA Pédagogique",
    subtitle:
      "Identifiez les forces de l'élève et recevez des recommandations sur mesure.",
    lottie: ASSETS.onlineTutoring,
    icon: Rocket,
    color: COLORS.primary.DEFAULT,
  },
  {
    title: "Planning Stratégique",
    subtitle:
      "Orchestrez les sessions tutorées et l'apprentissage en toute simplicité.",
    lottie: ASSETS.schedulingCalenderWoman,
    icon: Target,
    color: COLORS.amber.DEFAULT,
  },
  {
    title: "Ressources Illimitées",
    subtitle:
      "Accédez à une vaste bibliothèque de cours et d'exercices interactifs.",
    lottie: ASSETS.boyStudyDesk,
    icon: BookOpen,
    color: COLORS.purple.DEFAULT,
  },
  {
    title: "Communauté Active",
    subtitle:
      "Échangez, partagez et grandissez avec notre réseau d'experts passionnés.",
    lottie: ASSETS.community,
    icon: Users,
    color: COLORS.amber.DEFAULT,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const [step, setStep] = useState(0);

  const transitionProgress = useSharedValue(1);

  const handleNext = () => {
    if (step < UNIFIED_FLOW.length - 1) {
      transitionProgress.value = withTiming(0, { duration: 300 }, () => {
        runOnJS(setStep)(step + 1);
        transitionProgress.value = withSpring(1, {
          damping: 15,
          stiffness: 100,
        });
      });
    } else {
      markOnboardingCompleted().finally(() => {
        router.replace("/(auth)/sign-in");
      });
    }
  };

  const handleBack = () => {
    if (step > 0) {
      transitionProgress.value = withTiming(0, { duration: 300 }, () => {
        runOnJS(setStep)(step - 1);
        transitionProgress.value = withSpring(1, {
          damping: 15,
          stiffness: 100,
        });
      });
    }
  };

  const lottieAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: transitionProgress.value,
      transform: [
        { scale: interpolate(transitionProgress.value, [0, 1], [0.9, 1]) },
        { translateY: interpolate(transitionProgress.value, [0, 1], [20, 0]) },
      ],
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: transitionProgress.value,
      transform: [
        { translateY: interpolate(transitionProgress.value, [0, 1], [40, 0]) },
      ],
    };
  });

  const logoStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: interpolate(transitionProgress.value, [0.8, 1], [1.1, 1]) },
      ],
    };
  });

  const handleSkip = () => {
    markOnboardingCompleted().finally(() => {
      router.replace("/(auth)/sign-in");
    });
  };

  const totalSteps = UNIFIED_FLOW.length;
  const currentStepData = UNIFIED_FLOW[step];

  const Stepper = () => {
    return (
      <View style={styles.stepperContainer}>
        {UNIFIED_FLOW.map((_, i) => (
          <View
            key={i}
            style={[
              styles.stepperBar,
              {
                backgroundColor:
                  i <= step ? COLORS.primary.DEFAULT : colors.surfaceTertiary,
                flex: 1,
              },
            ]}
          />
        ))}
      </View>
    );
  };

  const isLastStep = step === totalSteps - 1;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topHeader}>
          <HapticPressable
            style={[styles.headerIconButton, step === 0 && { opacity: 0 }]}
            onPress={handleBack}
            disabled={step === 0}
          >
            <ArrowLeft size={24} color={colors.textPrimary} />
          </HapticPressable>

          <Animated.View style={logoStyle}>
            <BrandingLogo size={40} showName={false} />
          </Animated.View>

          <HapticPressable style={styles.skipHeaderButton} onPress={handleSkip}>
            <Text
              style={[styles.skipHeaderText, { color: colors.textSecondary }]}
            >
              Passer
            </Text>
          </HapticPressable>
        </View>

        <Stepper />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.mainContent}>
            <View style={styles.stepContainer}>
              <Animated.View
                style={[styles.lottieContainer, lottieAnimatedStyle]}
              >
                <LottieView
                  key={`lottie-${step}`}
                  source={currentStepData.lottie}
                  autoPlay
                  loop
                  resizeMode="contain"
                  style={styles.lottieAnimation}
                />
              </Animated.View>

              <Animated.View style={[styles.textContainer, textAnimatedStyle]}>
                <Animated.Text
                  key={`title-${step}`}
                  entering={FadeInUp.delay(100).springify()}
                  exiting={FadeOutUp}
                  style={[styles.contentTitle, { color: colors.textPrimary }]}
                >
                  {currentStepData.title}
                </Animated.Text>
                <Animated.Text
                  key={`subtitle-${step}`}
                  entering={FadeInUp.delay(200).springify()}
                  exiting={FadeOutUp}
                  style={[
                    styles.contentSubtitle,
                    { color: colors.textSecondary },
                  ]}
                >
                  {currentStepData.subtitle}
                </Animated.Text>
              </Animated.View>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.footerStepText, { color: colors.textSecondary }]}
            >
              Étape {step + 1} sur {totalSteps}
            </Text>
          </View>

          <Animated.View layout={Layout.springify()}>
            <HapticPressable
              style={[
                styles.nextIconButton,
                { backgroundColor: COLORS.primary.DEFAULT },
              ]}
              onPress={handleNext}
            >
              {isLastStep ? (
                <Check size={28} color="white" />
              ) : (
                <ArrowRight size={28} color="white" />
              )}
            </HapticPressable>
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: 60,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  skipHeaderButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  skipHeaderText: {
    fontFamily: FONTS.secondary,
    fontSize: 14,
    fontWeight: "600",
  },

  // Stepper
  stepperContainer: {
    flexDirection: "row",
    height: 4,
    gap: 4,
    paddingHorizontal: 24,
    marginVertical: 8,
  },
  stepperBar: {
    height: "100%",
    borderRadius: 2,
  },

  scrollContent: {
    flexGrow: 1,
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
    paddingBottom: 40,
  },
  stepContainer: {
    width: "100%",
    alignItems: "center",
  },
  lottieContainer: {
    alignItems: "center",
    justifyContent: "center",
    width: width - 48,
    height: height * 0.35,
    marginBottom: 30,
  },
  lottieAnimation: {
    width: "100%",
    height: "100%",
  },
  textContainer: {
    alignItems: "center",
    width: "100%",
  },
  contentTitle: {
    fontFamily: FONTS.fredoka,
    fontSize: 28,
    textAlign: "center",
    marginBottom: 12,
  },
  contentSubtitle: {
    fontFamily: FONTS.secondary,
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
    paddingHorizontal: 10,
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === "ios" ? 20 : 30,
    paddingTop: 10,
  },
  footerStepText: {
    fontFamily: FONTS.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  nextIconButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
});
