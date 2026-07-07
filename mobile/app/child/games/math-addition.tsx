import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated as RNAnimated,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Star, Trophy } from "lucide-react-native";
import Animated, { FadeInDown, ZoomIn, ZoomOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { type ThemeColors } from "@/constants/theme";
import { useProfile } from "@/hooks/api/auth";
import { useRecordActivity } from "@/hooks/api/performance";
import { useSubjects } from "@/hooks/api/subjects";

export default function MathAdditionGame() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: profile } = useProfile();
  const childId = profile?.child?.id ?? "";
  const recordActivity = useRecordActivity(childId);
  const { data: subjects = [] } = useSubjects();
  const mathSubjectId = useMemo(
    () =>
      subjects.find((s) => /math/i.test(s.name))?.id,
    [subjects],
  );
  const [score, setScore] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [num1, setNum1] = useState(0);
  const [num2, setNum2] = useState(0);
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [options, setOptions] = useState<number[]>([]);
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(
    null,
  );
  const [totalQuestions] = useState(10);
  const [gameOver, setGameOver] = useState(false);

  const scaleAnim = new RNAnimated.Value(1);

  useEffect(() => {
    generateQuestion();
  }, []);

  const resetGame = () => {
    setScore(0);
    setCurrentQuestion(0);
    setGameOver(false);
    setShowFeedback(null);
    generateQuestion();
  };

  const generateQuestion = () => {
    const n1 = Math.floor(Math.random() * 50) + 1;
    const n2 = Math.floor(Math.random() * 50) + 1;
    const answer = n1 + n2;

    setNum1(n1);
    setNum2(n2);
    setCorrectAnswer(answer);

    // Generate 4 options including the correct answer
    const wrongOptions: number[] = [];
    while (wrongOptions.length < 3) {
      const wrong = answer + Math.floor(Math.random() * 20) - 10;
      if (wrong !== answer && wrong > 0 && !wrongOptions.includes(wrong)) {
        wrongOptions.push(wrong);
      }
    }

    const allOptions = [...wrongOptions, answer].sort(
      () => Math.random() - 0.5,
    );
    setOptions(allOptions);
  };

  const handleAnswer = (selected: number) => {
    const isCorrect = selected === correctAnswer;

    setShowFeedback(isCorrect ? "correct" : "wrong");

    RNAnimated.sequence([
      RNAnimated.timing(scaleAnim, {
        toValue: 1.1,
        duration: 100,
        useNativeDriver: true,
      }),
      RNAnimated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    if (isCorrect) {
      setScore(score + 10);
    }

    setTimeout(() => {
      setShowFeedback(null);
      if (currentQuestion + 1 < totalQuestions) {
        setCurrentQuestion(currentQuestion + 1);
        generateQuestion();
      } else {
        if (childId) {
          const finalScore = isCorrect ? score + 10 : score;
          recordActivity.mutate({
            activityType: "game",
            title: "Jeu d'addition",
            subjectId: mathSubjectId,
            score: Math.round((finalScore / (totalQuestions * 10)) * 100),
          });
        }
        setGameOver(true);
      }
    }, 1000);
  };

  const progress = ((currentQuestion + 1) / totalQuestions) * 100;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <LinearGradient colors={["#3B82F6", "#2563EB"]} style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
        >
          <ArrowLeft size={28} color="white" />
        </Pressable>

        <View style={styles.headerContent}>
          <View style={styles.scoreContainer}>
            <Star size={24} color="#FBBF24" fill="#FBBF24" />
            <Text style={styles.scoreText}>{score}</Text>
          </View>

          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>
              Question {currentQuestion + 1}/{totalQuestions}
            </Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          key={`question-${currentQuestion}`}
          entering={FadeInDown.springify()}
          style={styles.questionCard}
        >
          <Text style={styles.questionTitle}>Combien font :</Text>
          <View style={styles.equationContainer}>
            <Text style={styles.number}>{num1}</Text>
            <Text style={styles.operator}>+</Text>
            <Text style={styles.number}>{num2}</Text>
            <Text style={styles.operator}>=</Text>
            <Text style={styles.questionMark}>?</Text>
          </View>
        </Animated.View>

        <View style={styles.optionsContainer}>
          {options.map((option, index) => (
            <Animated.View
              key={`${currentQuestion}-${option}`}
              entering={ZoomIn.delay(100 * index).springify()}
              style={styles.optionWrapper}
            >
              <Pressable
                onPress={() => handleAnswer(option)}
                disabled={showFeedback !== null}
                style={({ pressed }) => [
                  styles.optionButton,
                  pressed && styles.optionButtonPressed,
                  showFeedback === "correct" &&
                    option === correctAnswer &&
                    styles.optionCorrect,
                  showFeedback === "wrong" &&
                    option === correctAnswer &&
                    styles.optionCorrect,
                ]}
              >
                <Text style={styles.optionText}>{option}</Text>
              </Pressable>
            </Animated.View>
          ))}
        </View>

        {showFeedback && (
          <Animated.View
            entering={ZoomIn.springify()}
            exiting={ZoomOut}
            style={[
              styles.feedbackContainer,
              showFeedback === "correct"
                ? styles.feedbackCorrect
                : styles.feedbackWrong,
            ]}
          >
            {showFeedback === "correct" ? (
              <>
                <Trophy size={32} color="white" />
                <Text style={styles.feedbackText}>Bravo ! 🎉</Text>
              </>
            ) : (
              <>
                <Text style={styles.feedbackText}>
                  Essaie encore ! La bonne réponse est {correctAnswer}
                </Text>
              </>
            )}
          </Animated.View>
        )}
      </ScrollView>

      {gameOver && (
        <Animated.View entering={ZoomIn.springify()} style={styles.winOverlay}>
          <View style={styles.winCard}>
            <Trophy size={64} color="#FBBF24" />
            <Text style={styles.winTitle}>Bravo ! 🎉</Text>
            <Text style={styles.winMessage}>
              Tu as terminé le jeu avec {score} points !
            </Text>
            <View style={styles.winButtons}>
              <Pressable
                onPress={resetGame}
                accessibilityRole="button"
                accessibilityLabel="Rejouer"
                style={({ pressed }) => [
                  styles.playAgainButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.playAgainText}>Rejouer</Text>
              </Pressable>
              <Pressable
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel="Retour au menu"
                style={({ pressed }) => [
                  styles.backToMenuButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.backToMenuText}>Retour</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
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
      paddingTop: 56,
      paddingBottom: 24,
      paddingHorizontal: 24,
    },
    backButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: "rgba(255,255,255,0.2)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    headerContent: {
      gap: 16,
    },
    scoreContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "rgba(255,255,255,0.2)",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 24,
      alignSelf: "flex-start",
    },
    scoreText: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: "white",
    },
    progressContainer: {
      gap: 8,
    },
    progressText: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: "white",
    },
    progressBar: {
      height: 8,
      backgroundColor: "rgba(255,255,255,0.3)",
      borderRadius: 4,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: "#10B981",
      borderRadius: 4,
    },
    content: {
      flex: 1,
    },
    contentInner: {
      padding: 24,
      paddingBottom: 48,
    },
    questionCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 32,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 4,
      marginBottom: 32,
    },
    questionTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 20,
      color: colors.textSecondary,
      marginBottom: 24,
    },
    equationContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    number: {
      fontFamily: FONTS.fredoka,
      fontSize: 48,
      color: colors.textPrimary,
    },
    operator: {
      fontFamily: FONTS.fredoka,
      fontSize: 40,
      color: "#3B82F6",
    },
    questionMark: {
      fontFamily: FONTS.fredoka,
      fontSize: 48,
      color: "#EC4899",
    },
    optionsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      justifyContent: "center",
    },
    optionWrapper: {
      width: "47%",
    },
    optionButton: {
      backgroundColor: colors.surface,
      width: "100%",
      height: 80,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 3,
    },
    optionButtonPressed: {
      transform: [{ scale: 0.95 }],
    },
    optionCorrect: {
      backgroundColor: "#10B981",
    },
    optionText: {
      fontFamily: FONTS.fredoka,
      fontSize: 36,
      color: colors.textPrimary,
    },
    feedbackContainer: {
      position: "absolute",
      bottom: 32,
      left: 24,
      right: 24,
      padding: 24,
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      justifyContent: "center",
    },
    feedbackCorrect: {
      backgroundColor: "#10B981",
    },
    feedbackWrong: {
      backgroundColor: "#EF4444",
    },
    feedbackText: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: "white",
    },
    winOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.7)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    winCard: {
      backgroundColor: colors.surface,
      borderRadius: 32,
      padding: 32,
      alignItems: "center",
      gap: 20,
      width: "100%",
      maxWidth: 400,
    },
    winTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 36,
      color: colors.textPrimary,
    },
    winMessage: {
      fontFamily: FONTS.secondary,
      fontSize: 18,
      color: colors.textSecondary,
      textAlign: "center",
    },
    winButtons: {
      flexDirection: "row",
      gap: 12,
      width: "100%",
    },
    playAgainButton: {
      flex: 1,
      backgroundColor: "#3B82F6",
      paddingVertical: 16,
      borderRadius: 20,
      alignItems: "center",
    },
    backToMenuButton: {
      flex: 1,
      backgroundColor: "#E2E8F0",
      paddingVertical: 16,
      borderRadius: 20,
      alignItems: "center",
    },
    buttonPressed: {
      transform: [{ scale: 0.95 }],
    },
    playAgainText: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: "white",
    },
    backToMenuText: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: colors.textPrimary,
    },
  });
