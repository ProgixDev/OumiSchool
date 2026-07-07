import React, { useState, useEffect, useMemo } from "react";
import { View, Text, StyleSheet, Pressable, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Star, Trophy, CheckCircle } from "lucide-react-native";
import Animated, {
  FadeInDown,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { useTheme } from "@/hooks/use-theme";
import { type ThemeColors } from "@/constants/theme";
import { useProfile } from "@/hooks/api/auth";
import { useRecordActivity } from "@/hooks/api/performance";
import { useSubjects } from "@/hooks/api/subjects";

const VERBS = [
  {
    infinitive: "manger",
    subject: "je",
    conjugation: "mange",
    translation: "to eat",
  },
  {
    infinitive: "finir",
    subject: "tu",
    conjugation: "finis",
    translation: "to finish",
  },
  {
    infinitive: "être",
    subject: "il/elle",
    conjugation: "est",
    translation: "to be",
  },
  {
    infinitive: "avoir",
    subject: "nous",
    conjugation: "avons",
    translation: "to have",
  },
  {
    infinitive: "aller",
    subject: "vous",
    conjugation: "allez",
    translation: "to go",
  },
  {
    infinitive: "faire",
    subject: "ils/elles",
    conjugation: "font",
    translation: "to do/make",
  },
  {
    infinitive: "parler",
    subject: "je",
    conjugation: "parle",
    translation: "to speak",
  },
  {
    infinitive: "venir",
    subject: "tu",
    conjugation: "viens",
    translation: "to come",
  },
];

export default function FrenchConjugationGame() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: profile } = useProfile();
  const childId = profile?.child?.id ?? "";
  const recordActivity = useRecordActivity(childId);
  const { data: subjects = [] } = useSubjects();
  const frenchSubjectId = useMemo(
    () => subjects.find((s) => /fran/i.test(s.name))?.id,
    [subjects],
  );
  const [score, setScore] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(
    null,
  );
  const [totalQuestions] = useState(8);
  const [questions, setQuestions] = useState<typeof VERBS>([]);
  const [gameOver, setGameOver] = useState(false);

  useEffect(() => {
    // Shuffle and select questions
    const shuffled = [...VERBS].sort(() => Math.random() - 0.5);
    setQuestions(shuffled.slice(0, totalQuestions));
  }, [totalQuestions]);

  const resetGame = () => {
    setScore(0);
    setCurrentQuestion(0);
    setUserAnswer("");
    setShowFeedback(null);
    setGameOver(false);
    const shuffled = [...VERBS].sort(() => Math.random() - 0.5);
    setQuestions(shuffled.slice(0, totalQuestions));
  };

  const currentVerb = questions[currentQuestion];

  const handleSubmit = () => {
    if (!userAnswer.trim()) return;

    const isCorrect =
      userAnswer.trim().toLowerCase() === currentVerb.conjugation.toLowerCase();

    setShowFeedback(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      setScore(score + 10);
    }

    setTimeout(() => {
      setShowFeedback(null);
      setUserAnswer("");
      if (currentQuestion + 1 < totalQuestions) {
        setCurrentQuestion(currentQuestion + 1);
      } else {
        if (childId) {
          const finalScore = isCorrect ? score + 10 : score;
          recordActivity.mutate({
            activityType: "game",
            title: "Conjugaison",
            subjectId: frenchSubjectId,
            score: Math.round((finalScore / (totalQuestions * 10)) * 100),
          });
        }
        setGameOver(true);
      }
    }, 1500);
  };

  const progress = ((currentQuestion + 1) / totalQuestions) * 100;

  if (!currentVerb) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Text>Chargement...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <LinearGradient colors={["#EC4899", "#DB2777"]} style={styles.header}>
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

      <View style={styles.content}>
        <Animated.View
          key={`question-${currentQuestion}`}
          entering={FadeInDown.springify()}
          style={styles.questionCard}
        >
          <Text style={styles.questionTitle}>Conjugue le verbe :</Text>

          <View style={styles.verbContainer}>
            <Text style={styles.infinitive}>{currentVerb.infinitive}</Text>
            <Text style={styles.translation}>({currentVerb.translation})</Text>
          </View>

          <View style={styles.sentenceContainer}>
            <Text style={styles.subject}>{currentVerb.subject}</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                value={userAnswer}
                onChangeText={setUserAnswer}
                placeholder="..."
                placeholderTextColor={COLORS.secondary[400]}
                autoCapitalize="none"
                autoCorrect={false}
                onSubmitEditing={handleSubmit}
                editable={showFeedback === null}
              />
            </View>
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={!userAnswer.trim() || showFeedback !== null}
            style={({ pressed }) => [
              styles.submitButton,
              (!userAnswer.trim() || showFeedback !== null) &&
                styles.submitButtonDisabled,
              pressed && styles.submitButtonPressed,
            ]}
          >
            <Text style={styles.submitButtonText}>Vérifier</Text>
            <CheckCircle size={24} color="white" />
          </Pressable>
        </Animated.View>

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
                <Text style={styles.feedbackText}>Parfait ! 🎉</Text>
              </>
            ) : (
              <View style={styles.feedbackContent}>
                <Text style={styles.feedbackText}>
                  Presque ! La bonne réponse est :
                </Text>
                <Text style={styles.correctAnswerText}>
                  {currentVerb.subject} {currentVerb.conjugation}
                </Text>
              </View>
            )}
          </Animated.View>
        )}
      </View>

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
      padding: 24,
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
      gap: 24,
    },
    questionTitle: {
      fontFamily: FONTS.secondary,
      fontSize: 20,
      color: colors.textSecondary,
    },
    verbContainer: {
      alignItems: "center",
      gap: 8,
    },
    infinitive: {
      fontFamily: FONTS.fredoka,
      fontSize: 40,
      color: "#EC4899",
    },
    translation: {
      fontFamily: FONTS.secondary,
      fontSize: 16,
      color: colors.textSecondary,
      fontStyle: "italic",
    },
    sentenceContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      width: "100%",
      justifyContent: "center",
    },
    subject: {
      fontFamily: FONTS.fredoka,
      fontSize: 32,
      color: colors.textPrimary,
    },
    inputWrapper: {
      borderBottomWidth: 3,
      borderBottomColor: "#EC4899",
      minWidth: 150,
    },
    input: {
      fontFamily: FONTS.fredoka,
      fontSize: 32,
      color: colors.textPrimary,
      textAlign: "center",
      paddingVertical: 8,
    },
    submitButton: {
      backgroundColor: "#EC4899",
      paddingHorizontal: 32,
      paddingVertical: 16,
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      shadowColor: "#EC4899",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
    },
    submitButtonDisabled: {
      backgroundColor: COLORS.secondary[300],
      shadowOpacity: 0,
    },
    submitButtonPressed: {
      transform: [{ scale: 0.95 }],
    },
    submitButtonText: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: "white",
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
    feedbackContent: {
      alignItems: "center",
      gap: 8,
    },
    feedbackText: {
      fontFamily: FONTS.fredoka,
      fontSize: 18,
      color: "white",
      textAlign: "center",
    },
    correctAnswerText: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: "white",
      textAlign: "center",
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
      backgroundColor: "#EC4899",
      paddingVertical: 16,
      borderRadius: 20,
      alignItems: "center",
    },
    backToMenuButton: {
      flex: 1,
      backgroundColor: COLORS.secondary[200],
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
