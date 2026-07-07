import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ChevronRight,
  Check,
  Info,
  Calendar,
} from "lucide-react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeInRight,
  FadeOutLeft,
  FadeOutUp,
  Layout,
  useAnimatedStyle,
  interpolateColor,
  useSharedValue,
  withSpring,
  interpolate,
} from "react-native-reanimated";
import DateTimePicker from "@react-native-community/datetimepicker";

import { COLORS } from "@/config/colors";
import { FONTS } from "@/config/fonts";
import { SPACING, RADIUS } from "@/constants/tokens";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorAlert } from "@/components/ui";
import { BlobBackground } from "@/components/ui/BlobBackground";
import { ThemeSelector } from "@/components/ThemeSelector";
import { BrandingLogo } from "@/components/BrandingLogo";
import { ASSETS } from "@/config/assets";
import LottieView from "lottie-react-native";
import { useRegister } from "@/hooks/api/auth";
import { useAppDispatch } from "@/store/hooks";
import { saveAuthState } from "@/store/slices/authSlice";
import {
  useSubscriptionPlans,
  useCreateSubscription,
} from "@/hooks/api/subscriptions";
import { useSubjects } from "@/hooks/api/subjects";
import { useUpdateTutorProfile } from "@/hooks/api/tutors";
import { useCreateChild } from "@/hooks/api/parent";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { Colors } from "@/constants/theme";
import {
  signUpAccountSchema,
  tutorPrefsSchema,
  childSchema,
} from "@/utils/validation";
import { useThemeTransition } from "@/components/providers/ThemeTransitionProvider";

const ROLE_COLORS = {
  parent: {
    main: COLORS.purple[600],
    light: COLORS.purple[50],
    dark: COLORS.purple[900],
  },
  tutor: {
    main: COLORS.green[600],
    light: COLORS.green[50],
    dark: COLORS.green[900],
  },
};

const GRADES = [
  { id: "PS", label: "Petite Section", short: "PS" },
  { id: "MS", label: "Moyenne Section", short: "MS" },
  { id: "GS", label: "Grande Section", short: "GS" },
  { id: "CP", label: "CP", short: "CP" },
  { id: "CE1", label: "CE1", short: "CE1" },
  { id: "CE2", label: "CE2", short: "CE2" },
  { id: "CM1", label: "CM1", short: "CM1" },
  { id: "CM2", label: "CM2", short: "CM2" },
];

type Role = "parent" | "tutor";
type StepId =
  | "role"
  | "account"
  | "plan"
  | "tutor-prefs"
  | "child"
  | "tutor-summary";

function getSteps(role: Role | null): StepId[] {
  if (role === "parent") return ["role", "account", "plan", "child"];
  if (role === "tutor")
    return ["role", "account", "tutor-prefs", "tutor-summary"];
  return ["role"];
}

function getTotalSteps(role: Role | null): number {
  return getSteps(role).length;
}

export default function SignUpScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const registerMutation = useRegister();
  const createSubscriptionMutation = useCreateSubscription();
  const updateTutorMutation = useUpdateTutorProfile();
  const createChildMutation = useCreateChild();
  const { colors: themeColors, isDark } = useTheme();
  const { progress } = useThemeTransition();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);

  const animatedContainerStyle = useAnimatedStyle(() => {
    return {
      backgroundColor: interpolateColor(
        progress.value,
        [0, 1],
        [Colors.light.surface, Colors.dark.surface],
      ),
    };
  });

  const [currentStep, setCurrentStep] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  const transitionProgress = useSharedValue(0);

  useEffect(() => {
    transitionProgress.value = withSpring(currentStep > 0 ? 1 : 0, {
      damping: 20,
      stiffness: 90,
      mass: 1,
    });
  }, [currentStep, transitionProgress]);

  const logoStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(transitionProgress.value, [0, 0.3], [1, 0]),
      transform: [
        {
          translateY: interpolate(transitionProgress.value, [0, 1], [0, -100]),
        },
        { scale: interpolate(transitionProgress.value, [0, 1], [1, 0.4]) },
      ],
    };
  });

  const heroLottieStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(transitionProgress.value, [0.1, 0.5], [0, 1]),
      transform: [
        { scale: interpolate(transitionProgress.value, [0, 1], [0.8, 1.1]) },
        { translateY: interpolate(transitionProgress.value, [0, 1], [20, 0]) },
      ],
    };
  });

  const headerTextStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(transitionProgress.value, [0, 0.5], [1, 1]), // Keep visible
      transform: [
        { translateY: interpolate(transitionProgress.value, [0, 1], [0, 10]) }, // Subtle downward push
      ],
    };
  });

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [sessionModes, setSessionModes] = useState({
    online: false,
    presential: false,
  });
  const [sessionTypes, setSessionTypes] = useState({
    individual: false,
    group: false,
  });
  const [hourlyRate, setHourlyRate] = useState("");
  const [bio, setBio] = useState("");

  const [childName, setChildName] = useState("");
  const [childGrade, setChildGrade] = useState("");
  const [childDateOfBirth, setChildDateOfBirth] = useState("");

  const steps = getSteps(role);
  const totalSteps = getTotalSteps(role);
  const currentStepId = steps[currentStep] ?? "role";

  const colors = useMemo(() => {
    const base = role ? ROLE_COLORS[role] : ROLE_COLORS.parent;
    if (isDark) {
      return {
        ...base,
        light: base.main + "20",
      };
    }
    return base;
  }, [role, isDark]);

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setError(null);
    } else {
      router.back();
    }
  };

  const handleSelectRole = (selected: Role) => {
    setRole(selected);
    setCurrentStep(1);
    setError(null);
  };

  const handleRegister = async () => {
    if (!role) return;
    setError(null);
    try {
      const data = await registerMutation.mutateAsync({
        email,
        password,
        role: role.toUpperCase() as "PARENT" | "TUTOR",
        firstName,
        lastName: lastName || firstName,
      });
      const appRole: "parent" | "tutor" =
        data.user.role.toUpperCase() === "TUTOR" ? "tutor" : "parent";
      dispatch(
        saveAuthState({
          user: {
            id: data.user.id,
            email: data.user.email,
            name: `${firstName} ${lastName}`.trim(),
            role: appRole,
          },
          token: data.tokens.accessToken,
        }) as any,
      );
      setCurrentStep(currentStep + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inscription échouée");
    }
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
  };

  const handlePlanContinue = async () => {
    setError(null);
    if (selectedPlanId) {
      try {
        await createSubscriptionMutation.mutateAsync({
          planId: selectedPlanId,
        });
      } catch {
        // Non-blocking
      }
    }
    setCurrentStep(currentStep + 1);
  };

  const handleTutorPrefsContinue = async () => {
    setError(null);
    const sessionPricing: Record<string, unknown> = {};
    const rate = parseFloat(hourlyRate) || 0;

    if (sessionTypes.individual) {
      sessionPricing.individual = {
        ...(sessionModes.online && {
          online: { pricePerStudent: rate, accepted: true },
        }),
        ...(sessionModes.presential && {
          presential: { pricePerStudent: rate, accepted: true },
        }),
      };
    }
    if (sessionTypes.group) {
      sessionPricing.group = {
        ...(sessionModes.online && {
          online: { pricePerStudent: rate, accepted: true },
        }),
        ...(sessionModes.presential && {
          presential: { pricePerStudent: rate, accepted: true },
        }),
      };
    }

    try {
      await updateTutorMutation.mutateAsync({
        subjects: selectedSubjects,
        sessionPricing,
        hourlyRate: rate || undefined,
        bio: bio || undefined,
      });
      setCurrentStep(currentStep + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la mise à jour",
      );
    }
  };

  const handleCreateChild = async () => {
    setError(null);
    try {
      await createChildMutation.mutateAsync({
        name: childName,
        grade: childGrade,
        dateOfBirth: new Date(childDateOfBirth).toISOString(),
      });
      router.replace("/parent/profile/subscription");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la création",
      );
    }
  };

  const renderProgressBar = () => {
    if (currentStep === 0) return null;
    const progressVal = ((currentStep + 1) / totalSteps) * 100;
    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <Animated.View
            layout={Layout.springify()}
            style={[
              styles.progressBar,
              { width: `${progressVal}%`, backgroundColor: colors.main },
            ]}
          />
        </View>
      </View>
    );
  };

  const renderStepContent = () => {
    switch (currentStepId) {
      case "role":
        return <RoleStep onSelect={handleSelectRole} />;
      case "account":
        return (
          <AccountStep
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            confirmPassword={confirmPassword}
            setConfirmPassword={setConfirmPassword}
            acceptedTerms={acceptedTerms}
            setAcceptedTerms={setAcceptedTerms}
            error={error}
            setError={setError}
            isLoading={registerMutation.isPending}
            onSubmit={handleRegister}
            role={role!}
            colors={colors}
          />
        );
      case "plan":
        return (
          <PlanStep
            selectedPlanId={selectedPlanId}
            onSelectPlan={handleSelectPlan}
            isCreating={createSubscriptionMutation.isPending}
            onContinue={handlePlanContinue}
            colors={colors}
          />
        );
      case "tutor-prefs":
        return (
          <TutorPrefsStep
            selectedSubjects={selectedSubjects}
            setSelectedSubjects={setSelectedSubjects}
            sessionModes={sessionModes}
            setSessionModes={setSessionModes}
            sessionTypes={sessionTypes}
            setSessionTypes={setSessionTypes}
            hourlyRate={hourlyRate}
            setHourlyRate={setHourlyRate}
            bio={bio}
            setBio={setBio}
            error={error}
            setError={setError}
            isLoading={updateTutorMutation.isPending}
            onSubmit={handleTutorPrefsContinue}
            colors={colors}
          />
        );
      case "child":
        return (
          <ChildStep
            childName={childName}
            setChildName={setChildName}
            childGrade={childGrade}
            setChildGrade={setChildGrade}
            childDateOfBirth={childDateOfBirth}
            setChildDateOfBirth={setChildDateOfBirth}
            error={error}
            setError={setError}
            isLoading={createChildMutation.isPending}
            onSubmit={handleCreateChild}
            onSkip={() => router.replace("/(tabs)")}
            colors={colors}
          />
        );
      case "tutor-summary":
        return (
          <TutorSummaryStep
            firstName={firstName}
            lastName={lastName}
            email={email}
            selectedSubjects={selectedSubjects}
            sessionModes={sessionModes}
            sessionTypes={sessionTypes}
            hourlyRate={hourlyRate}
            bio={bio}
            onFinish={() => router.replace("/(tabs-tutor)")}
            colors={colors}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <BlobBackground />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.7}
              accessibilityLabel="Retour"
              accessibilityRole="button"
              accessibilityHint="Retourne à l'étape précédente"
            >
              <ArrowLeft size={22} color={themeColors.textPrimary} />
            </TouchableOpacity>
            {renderProgressBar()}
            <ThemeSelector />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.logoHeader} accessibilityRole="header">
              <View
                style={{
                  height: 180,
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Animated.View style={[styles.logoWrapper, logoStyle]}>
                  <BrandingLogo size={80} />
                </Animated.View>

                {role && (
                  <Animated.View
                    style={[styles.heroLottieContainer, heroLottieStyle]}
                  >
                    <LottieView
                      source={
                        role === "parent" ? ASSETS.parent : ASSETS.teacher
                      }
                      autoPlay
                      loop
                      style={styles.heroLottie}
                      resizeMode="contain"
                    />
                  </Animated.View>
                )}
              </View>

              <Animated.View
                style={[styles.headerTextContainer, headerTextStyle]}
              >
                <Animated.Text
                  key={`title-${currentStepId}`}
                  entering={FadeInUp.duration(400)}
                  exiting={FadeOutUp.duration(300)}
                  style={[
                    styles.headerTitle,
                    { color: themeColors.textPrimary },
                  ]}
                >
                  {currentStepId === "role" ? "Commencez l'aventure" : null}
                  {currentStepId === "account" ? "Vos informations" : null}
                  {currentStepId === "plan" ? "Choisissez votre offre" : null}
                  {currentStepId === "tutor-prefs" ? "Vos préférences" : null}
                  {currentStepId === "child" ? "Votre enfant" : null}
                  {currentStepId === "tutor-summary" ? "Félicitations !" : null}
                </Animated.Text>
                <Animated.Text
                  key={`subtitle-${currentStepId}`}
                  entering={FadeInUp.delay(50).duration(400)}
                  exiting={FadeOutUp.duration(300)}
                  style={[
                    styles.headerSubtitle,
                    { color: themeColors.textSecondary },
                  ]}
                >
                  {currentStepId === "role"
                    ? "Comment souhaitez-vous utiliser Oumi'School ?"
                    : null}
                  {currentStepId === "account"
                    ? "Créez votre compte en quelques secondes"
                    : null}
                  {currentStepId === "plan"
                    ? "Sélectionnez le forfait qui vous convient"
                    : null}
                  {currentStepId === "tutor-prefs"
                    ? "Dites-nous en plus sur vos cours"
                    : null}
                  {currentStepId === "child"
                    ? "Ajoutez le profil de votre enfant"
                    : null}
                  {currentStepId === "tutor-summary"
                    ? "Vérifiez vos informations une dernière fois"
                    : null}
                </Animated.Text>
              </Animated.View>
            </View>

            {renderStepContent()}

            {currentStepId !== "role" && currentStepId !== "account" && (
              <Animated.View
                entering={FadeInDown.delay(400).duration(600)}
                style={styles.footer}
              >
                <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
                <TouchableOpacity
                  onPress={() => router.push("/sign-in")}
                  activeOpacity={0.6}
                  accessibilityRole="link"
                  accessibilityLabel="Se connecter"
                >
                  <Text style={[styles.signInText, { color: colors.main }]}>
                    Se connecter
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Animated.View>
  );
}

function RoleStep({ onSelect }: { onSelect: (role: Role) => void }) {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);
  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      <View style={styles.roleCardsContainer} accessibilityRole="menu">
        <RoleCard
          title="Je suis Parent"
          description="Trouvez des tuteurs qualifiés"
          lottie={ASSETS.parent}
          color={ROLE_COLORS.parent.main}
          onPress={() => onSelect("parent")}
          delay={100}
        />

        <RoleCard
          title="Je suis Tuteur"
          description="Proposez vos cours"
          lottie={ASSETS.teacher}
          color={ROLE_COLORS.tutor.main}
          onPress={() => onSelect("tutor")}
          delay={200}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
        <TouchableOpacity
          onPress={() => router.push("/sign-in")}
          activeOpacity={0.6}
          accessibilityRole="link"
          accessibilityLabel="Se connecter"
        >
          <Text style={[styles.signInText, { color: ROLE_COLORS.parent.main }]}>
            Se connecter
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

function RoleCard({ title, description, lottie, color, onPress, delay }: any) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(600)}>
      <TouchableOpacity
        style={[styles.roleCard, { borderColor: color + "40" }]}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={description}
      >
        <View style={styles.roleLottieContainer}>
          <LottieView
            source={lottie}
            autoPlay
            loop
            style={styles.roleLottie}
            resizeMode="contain"
          />
        </View>
        <View style={styles.roleCardContent}>
          <Text style={[styles.roleCardTitle, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <Text style={[styles.roleCardDesc, { color: colors.textSecondary }]}>
            {description}
          </Text>
        </View>
        <ChevronRight size={20} color={color} />
      </TouchableOpacity>
    </Animated.View>
  );
}

function AccountStep({
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  acceptedTerms,
  setAcceptedTerms,
  error,
  setError,
  isLoading,
  onSubmit,
  colors,
}: any) {
  const router = useRouter();
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);

  const validation = useMemo(() => {
    const result = signUpAccountSchema.safeParse({
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
    });
    return {
      success: result.success && acceptedTerms,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [firstName, lastName, email, password, confirmPassword, acceptedTerms]);

  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      <View style={styles.formContainer}>
        <View style={styles.nameRow}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Prénom"
              value={firstName}
              onChangeText={setFirstName}
              containerStyle={styles.inputContainer}
              style={styles.input}
              error={
                firstName.length > 0
                  ? validation.errors.firstName?.[0]
                  : undefined
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Nom"
              value={lastName}
              onChangeText={setLastName}
              containerStyle={styles.inputContainer}
              style={styles.input}
              error={
                lastName.length > 0
                  ? validation.errors.lastName?.[0]
                  : undefined
              }
            />
          </View>
        </View>

        <Input
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          containerStyle={styles.inputContainer}
          style={styles.input}
          error={email.length > 0 ? validation.errors.email?.[0] : undefined}
        />

        <Input
          placeholder="Mot de passe"
          value={password}
          onChangeText={setPassword}
          isPassword
          containerStyle={styles.inputContainer}
          style={styles.input}
          error={
            password.length > 0 ? validation.errors.password?.[0] : undefined
          }
        />

        <Input
          placeholder="Confirmer"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          isPassword
          containerStyle={styles.inputContainer}
          style={styles.input}
          error={
            confirmPassword.length > 0
              ? validation.errors.confirmPassword?.[0]
              : undefined
          }
        />

        <TouchableOpacity
          style={styles.termsRow}
          onPress={() => setAcceptedTerms(!acceptedTerms)}
          activeOpacity={0.7}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acceptedTerms }}
          accessibilityLabel="J'accepte les conditions"
        >
          <View
            style={[
              styles.checkbox,
              acceptedTerms && {
                backgroundColor: colors.main,
                borderColor: colors.main,
              },
            ]}
          >
            {acceptedTerms && <Check size={12} color="white" />}
          </View>
          <Text style={styles.termsText}>
            J&apos;accepte les{" "}
            <Text style={[styles.termsLink, { color: colors.main }]}>
              conditions
            </Text>
          </Text>
        </TouchableOpacity>

        {error && (
          <ErrorAlert message={error} onDismiss={() => setError(null)} />
        )}

        <Button
          title="Créer mon compte"
          onPress={onSubmit}
          isLoading={isLoading}
          disabled={!validation.success}
          fullWidth
          style={[styles.primaryButton, { backgroundColor: colors.main }]}
          accessibilityRole="button"
          accessibilityState={{
            disabled: !validation.success,
            busy: isLoading,
          }}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>{"Déjà un compte ? "}</Text>
        <TouchableOpacity
          onPress={() => router.push("/sign-in")}
          activeOpacity={0.6}
          accessibilityRole="link"
          accessibilityLabel="Se connecter"
        >
          <Text style={[styles.signInText, { color: colors.main }]}>
            Se connecter
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

function PlanStep({
  selectedPlanId,
  onSelectPlan,
  isCreating,
  onContinue,
  colors,
}: any) {
  const { data: plans = [], isLoading } = useSubscriptionPlans();
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);

  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={colors.main}
          style={{ paddingVertical: 40 }}
          accessibilityLabel="Chargement des plans"
        />
      ) : (
        <View style={styles.plansContainer} accessibilityRole="radiogroup">
          {plans.map((plan, index) => (
            <PlanOptionCard
              key={plan.id}
              plan={plan}
              isSelected={selectedPlanId === plan.id}
              isPopular={plans.length >= 3 && index === 1}
              onSelect={() => onSelectPlan(plan.id)}
              colors={colors}
              delay={index * 100}
            />
          ))}
        </View>
      )}

      <View style={styles.planInfoCard}>
        <Info size={14} color={COLORS.info} />
        <Text style={styles.planInfoText}>
          Paiement ultérieur. Aucun prélèvement immédiat.
        </Text>
      </View>

      <Button
        title="Confirmer"
        onPress={onContinue}
        isLoading={isCreating}
        disabled={!selectedPlanId}
        fullWidth
        style={[
          styles.primaryButton,
          {
            backgroundColor: selectedPlanId ? colors.main : themeColors.border,
          },
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !selectedPlanId, busy: isCreating }}
      />
    </Animated.View>
  );
}

function PlanOptionCard({ plan, isSelected, onSelect, colors, delay }: any) {
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);
  return (
    <Animated.View entering={FadeInUp.delay(delay).duration(500)}>
      <TouchableOpacity
        style={[
          styles.planCard,
          isSelected && { borderColor: colors.main, borderWidth: 2 },
        ]}
        onPress={onSelect}
        activeOpacity={0.8}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={`${plan.name}, ${plan.price} euros par mois`}
        accessibilityHint={plan.description}
      >
        <View style={styles.planCardHeader}>
          <Text style={[styles.planCardName, { color: colors.textPrimary }]}>
            {plan.name}
          </Text>
          <Text style={[styles.planPrice, { color: colors.main }]}>
            {plan.price}€
          </Text>
        </View>
        <Text
          style={[styles.planCardDesc, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          {plan.description}
        </Text>
        {isSelected && (
          <View
            style={[styles.selectedIndicator, { backgroundColor: colors.main }]}
          >
            <Check size={14} color="white" strokeWidth={3} />
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

function TutorPrefsStep({
  selectedSubjects,
  setSelectedSubjects,
  sessionModes,
  setSessionModes,
  sessionTypes,
  setSessionTypes,
  hourlyRate,
  setHourlyRate,
  bio,
  setBio,
  error,
  setError,
  isLoading,
  onSubmit,
  colors,
}: any) {
  const { data: subjects = [] } = useSubjects();
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);

  const validation = useMemo(() => {
    const result = tutorPrefsSchema.safeParse({ selectedSubjects, hourlyRate });
    const atLeastOneMode = sessionModes.online || sessionModes.presential;
    const atLeastOneType = sessionTypes.individual || sessionTypes.group;

    return {
      success: result.success && atLeastOneMode && atLeastOneType,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [selectedSubjects, hourlyRate, sessionModes, sessionTypes]);

  const toggleSubject = (name: string) => {
    setSelectedSubjects(
      selectedSubjects.includes(name)
        ? selectedSubjects.filter((s: string) => s !== name)
        : [...selectedSubjects, name],
    );
  };

  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      <View style={styles.formContainer}>
        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Matières
        </Text>
        <View style={styles.subjectGrid} accessibilityRole="menu">
          {subjects.map((s: any) => {
            const isActive = selectedSubjects.includes(s.name);
            return (
              <TouchableOpacity
                key={s.id}
                style={[
                  styles.subjectChip,
                  isActive && {
                    backgroundColor: colors.main,
                    borderColor: colors.main,
                  },
                ]}
                onPress={() => toggleSubject(s.name)}
                accessibilityRole="togglebutton"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={s.name}
              >
                <Text
                  style={[
                    styles.subjectChipText,
                    {
                      color: isActive ? "white" : colors.textSecondary,
                      fontWeight: isActive ? "700" : "400",
                    },
                  ]}
                >
                  {s.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text
          style={[
            styles.sectionLabel,
            { marginTop: 20, color: colors.textPrimary },
          ]}
        >
          Mode & Type
        </Text>
        <View style={styles.toggleRow}>
          <ToggleItem
            active={sessionModes.online}
            label="En ligne"
            color={colors.main}
            onPress={() =>
              setSessionModes({ ...sessionModes, online: !sessionModes.online })
            }
          />
          <ToggleItem
            active={sessionModes.presential}
            label="Présentiel"
            color={colors.main}
            onPress={() =>
              setSessionModes({
                ...sessionModes,
                presential: !sessionModes.presential,
              })
            }
          />
        </View>

        <View style={[styles.toggleRow, { marginTop: 10 }]}>
          <ToggleItem
            active={sessionTypes.individual}
            label="Individuel"
            color={colors.main}
            onPress={() =>
              setSessionTypes({
                ...sessionTypes,
                individual: !sessionTypes.individual,
              })
            }
          />
          <ToggleItem
            active={sessionTypes.group}
            label="Groupe"
            color={colors.main}
            onPress={() =>
              setSessionTypes({ ...sessionTypes, group: !sessionTypes.group })
            }
          />
        </View>

        <View style={[styles.rateInputContainer, { marginTop: 20 }]}>
          <TextInput
            style={styles.rateInput}
            value={hourlyRate}
            onChangeText={(text) => setHourlyRate(text.replace(/[^0-9.]/g, ""))}
            placeholder="Tarif horaire"
            keyboardType="decimal-pad"
            placeholderTextColor={themeColors.textMuted}
            accessibilityLabel="Tarif horaire en euros"
          />
          <Text style={styles.rateSuffix}>€/h</Text>
        </View>

        <TextInput
          style={styles.bioInput}
          value={bio}
          onChangeText={setBio}
          placeholder="Votre bio..."
          multiline
          maxLength={300}
          accessibilityLabel="Votre biographie"
        />

        {error && (
          <ErrorAlert message={error} onDismiss={() => setError(null)} />
        )}

        <Button
          title="Continuer"
          onPress={onSubmit}
          isLoading={isLoading}
          disabled={!validation.success}
          fullWidth
          style={[styles.primaryButton, { backgroundColor: colors.main }]}
          accessibilityRole="button"
          accessibilityState={{
            disabled: !validation.success,
            busy: isLoading,
          }}
        />
      </View>
    </Animated.View>
  );
}

function ToggleItem({ active, label, color, onPress }: any) {
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);
  return (
    <TouchableOpacity
      style={[
        styles.toggleCard,
        active && { backgroundColor: color, borderColor: color },
      ]}
      onPress={onPress}
      accessibilityRole="togglebutton"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Text
        style={[
          styles.toggleCardText,
          active && { color: "white", fontWeight: "700" },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function ChildStep({
  childName,
  setChildName,
  childGrade,
  setChildGrade,
  childDateOfBirth,
  setChildDateOfBirth,
  error,
  setError,
  isLoading,
  onSubmit,
  onSkip,
  colors,
}: any) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);

  const validation = useMemo(() => {
    const result = childSchema.safeParse({
      name: childName,
      grade: childGrade,
      dateOfBirth: childDateOfBirth,
    });
    return {
      success: result.success,
      errors: !result.success ? result.error.flatten().fieldErrors : {},
    };
  }, [childName, childGrade, childDateOfBirth]);

  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      <View style={styles.formContainer}>
        <Input
          placeholder="Prénom de l'enfant"
          value={childName}
          onChangeText={setChildName}
          containerStyle={styles.inputContainer}
          style={styles.input}
          error={childName.length > 0 ? validation.errors.name?.[0] : undefined}
          accessibilityLabel="Prénom de l'enfant"
        />

        <TouchableOpacity
          style={styles.datePickerButton}
          onPress={() => setShowDatePicker(true)}
          accessibilityRole="button"
          accessibilityLabel="Sélectionner la date de naissance"
          accessibilityHint={childDateOfBirth || "Non définie"}
        >
          <Calendar size={18} color={colors.main} />
          <Text
            style={[
              styles.datePickerText,
              !childDateOfBirth && { color: themeColors.textMuted },
            ]}
          >
            {childDateOfBirth || "Date de naissance"}
          </Text>
        </TouchableOpacity>

        {showDatePicker && (
          <DateTimePicker
            value={childDateOfBirth ? new Date(childDateOfBirth) : new Date()}
            mode="date"
            onChange={(_: any, date?: Date) => {
              setShowDatePicker(false);
              if (date) setChildDateOfBirth(date.toISOString().split("T")[0]);
            }}
          />
        )}

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Niveau
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.gradesScroll}
          accessibilityRole="menu"
        >
          {GRADES.map((g) => (
            <TouchableOpacity
              key={g.id}
              style={[
                styles.gradePill,
                childGrade === g.id && {
                  backgroundColor: colors.main,
                  borderColor: colors.main,
                },
              ]}
              onPress={() => setChildGrade(g.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: childGrade === g.id }}
              accessibilityLabel={g.label}
            >
              <Text
                style={[
                  styles.gradeText,
                  {
                    color: childGrade === g.id ? "white" : colors.textSecondary,
                  },
                ]}
              >
                {g.short}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {error && (
          <ErrorAlert message={error} onDismiss={() => setError(null)} />
        )}

        <Button
          title="Ajouter"
          onPress={onSubmit}
          isLoading={isLoading}
          disabled={!validation.success}
          fullWidth
          style={[styles.primaryButton, { backgroundColor: colors.main }]}
          accessibilityRole="button"
          accessibilityState={{
            disabled: !validation.success,
            busy: isLoading,
          }}
        />

        <TouchableOpacity
          style={styles.skipButton}
          onPress={onSkip}
          accessibilityRole="button"
          accessibilityLabel="Passer cette étape"
        >
          <Text style={styles.skipButtonText}>Plus tard</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

function TutorSummaryStep({
  firstName,
  lastName,
  selectedSubjects,
  onFinish,
  colors,
}: any) {
  const { colors: themeColors } = useTheme();
  const styles = useMemo(() => createStyles(themeColors), [themeColors]);
  return (
    <Animated.View entering={FadeInRight.duration(500)} exiting={FadeOutLeft}>
      <View style={styles.summaryCard} accessibilityRole="summary">
        <SummaryRow label="Nom" value={`${firstName} ${lastName}`} />
        <SummaryRow
          label="Matières"
          value={selectedSubjects.join(", ")}
          isLast
        />
      </View>
      <Button
        title="Terminer"
        onPress={onFinish}
        fullWidth
        style={[styles.primaryButton, { backgroundColor: colors.main }]}
        accessibilityRole="button"
        accessibilityLabel="Terminer l'inscription"
      />
    </Animated.View>
  );
}

function SummaryRow({ label, value, isLast }: any) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <>
      <View style={styles.summaryRow} accessibilityLabel={`${label}: ${value}`}>
        <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
          {label}
        </Text>
        <Text style={[styles.summaryValue, { color: colors.textPrimary }]}>
          {value}
        </Text>
      </View>
      {!isLast && <View style={styles.summaryDivider} />}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 12,
      zIndex: 10,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceSecondary + "80",
      justifyContent: "center",
      alignItems: "center",
    },
    progressContainer: {
      flex: 1,
      marginHorizontal: 16,
    },
    progressTrack: {
      height: 4,
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 2,
    },
    progressBar: {
      height: "100%",
      borderRadius: 2,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: SPACING.lg,
      paddingTop: 40,
      paddingBottom: 40,
    },
    logoHeader: {
      alignItems: "center",
      marginBottom: SPACING.xl,
    },
    headerTextContainer: {
      alignItems: "center",
      marginTop: SPACING.lg,
      paddingHorizontal: SPACING.md,
      marginBottom: SPACING.md,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 22,
      fontWeight: "700",
      marginBottom: 8,
      textAlign: "center",
    },
    headerSubtitle: {
      fontSize: 14,
      textAlign: "center",
      lineHeight: 20,
    },
    logo: {
      width: 100,
      height: 100,
    },
    logoWrapper: {
      position: "absolute",
      top: 40,
      alignItems: "center",
      width: "100%",
    },
    heroLottieContainer: {
      width: 200,
      height: 200,
      justifyContent: "center",
      alignItems: "center",
    },
    heroLottie: {
      width: "100%",
      height: "100%",
    },
    formContainer: {
      width: "100%",
    },
    nameRow: {
      flexDirection: "row",
      gap: SPACING.sm,
    },
    inputContainer: {
      marginBottom: SPACING.sm,
    },
    input: {
      backgroundColor: colors.surfaceSecondary + "80",
      borderColor: colors.border + "40",
      height: 52,
      borderRadius: RADIUS.md,
    },
    termsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: SPACING.sm,
      marginVertical: SPACING.md,
    },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: 4,
      borderWidth: 1.5,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    termsText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    termsLink: {
      fontWeight: "700",
    },
    primaryButton: {
      height: 52,
      borderRadius: RADIUS.md,
      marginTop: SPACING.sm,
    },
    footer: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: SPACING.xl,
    },
    footerText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    signInText: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.accent,
    },

    // Role Cards
    roleCardsContainer: {
      gap: SPACING.md,
      marginBottom: SPACING.xl,
    },
    roleCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary + "80",
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      borderWidth: 1,
    },
    roleLottieContainer: {
      width: 60,
      height: 60,
      borderRadius: RADIUS.md,
      marginRight: SPACING.md,
      overflow: "hidden",
    },
    roleLottie: {
      width: "100%",
      height: "100%",
    },
    roleCardContent: {
      flex: 1,
    },
    roleCardTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
      fontWeight: "700",
    },
    roleCardDesc: {
      fontSize: 12,
      color: colors.textSecondary,
    },

    // Plans
    plansContainer: {
      gap: SPACING.sm,
      marginBottom: SPACING.lg,
    },
    planCard: {
      backgroundColor: colors.surfaceSecondary + "80",
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: colors.border + "40",
    },
    planCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    planCardName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    planPrice: {
      fontSize: 16,
      fontWeight: "800",
    },
    planCardDesc: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    selectedIndicator: {
      position: "absolute",
      top: -8,
      right: -8,
      width: 20,
      height: 20,
      borderRadius: RADIUS.full,
      justifyContent: "center",
      alignItems: "center",
    },
    planInfoCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: colors.info + "15",
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      marginBottom: SPACING.lg,
      borderWidth: 1,
      borderColor: colors.info + "30",
    },
    planInfoText: {
      fontSize: 11,
      color: colors.textSecondary,
    },

    // Prefs
    sectionLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: SPACING.sm,
    },
    subjectGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: SPACING.sm,
    },
    subjectChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surfaceSecondary + "80",
      borderWidth: 1,
      borderColor: colors.border + "40",
    },
    subjectChipText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    toggleRow: {
      flexDirection: "row",
      gap: SPACING.sm,
    },
    toggleCard: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 10,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceSecondary + "80",
      borderWidth: 1,
      borderColor: colors.border + "40",
    },
    toggleCardText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    rateInputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary + "80",
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.md,
      height: 52,
      borderWidth: 1,
      borderColor: colors.border + "40",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    rateInput: {
      flex: 1,
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: "700",
    },
    rateSuffix: {
      fontSize: 12,
      color: colors.textMuted,
    },
    bioInput: {
      backgroundColor: colors.surfaceSecondary + "80",
      borderRadius: RADIUS.md,
      padding: SPACING.md,
      fontSize: 14,
      color: colors.textPrimary,
      height: 80,
      textAlignVertical: "top",
      borderWidth: 1,
      borderColor: colors.border + "40",
      marginTop: SPACING.sm,
      marginBottom: SPACING.lg,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },

    // Child
    datePickerButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: colors.surfaceSecondary + "80",
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.border + "40",
      marginBottom: SPACING.lg,
    },
    datePickerText: {
      fontSize: 14,
      color: colors.textPrimary,
    },
    gradesScroll: {
      marginBottom: SPACING.lg,
    },
    gradePill: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceSecondary + "80",
      borderWidth: 1,
      borderColor: colors.border + "40",
      justifyContent: "center",
      alignItems: "center",
      marginRight: SPACING.sm,
    },
    gradeText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    skipButton: {
      alignItems: "center",
      marginTop: SPACING.md,
    },
    skipButtonText: {
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: "700",
    },

    // Summary
    summaryCard: {
      backgroundColor: colors.surfaceSecondary + "80",
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: colors.border + "40",
      marginBottom: SPACING.lg,
    },
    summaryRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    summaryLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    summaryValue: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "700",
    },
    summaryDivider: {
      height: 1,
      backgroundColor: colors.border + "20",
    },
  });
