import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  CreditCard,
  Check,
  Crown,
  Users,
  Calendar,
  Zap,
  Download,
  Plus,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { FONTS } from "@/config/fonts";
import { FeedbackModal } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { ThemeColors } from "@/constants/theme";
import {
  usePaymentMethods,
  useCreatePaymentMethod,
} from "@/hooks/api/payment-methods";

interface PlanCardProps {
  name: string;
  price: string;
  period: string;
  features: string[];
  isPopular?: boolean;
  isCurrent?: boolean;
  onSelect: () => void;
  delay: number;
  colors: ThemeColors;
}

const PlanCard: React.FC<PlanCardProps> = ({
  name,
  price,
  period,
  features,
  isPopular,
  isCurrent,
  onSelect,
  delay,
  colors,
}) => {
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(400)}>
      <View style={[styles.planCard, isCurrent && styles.planCardCurrent]}>
        {isPopular && (
          <View style={styles.popularBadge}>
            <Crown size={12} color="white" />
            <Text style={styles.popularText}>Populaire</Text>
          </View>
        )}
        <Text style={styles.planName}>{name}</Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{price}</Text>
          <Text style={styles.period}>/{period}</Text>
        </View>
        <View style={styles.featuresList}>
          {features.map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <View style={styles.checkIcon}>
                <Check size={14} color={colors.accent} />
              </View>
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>
        {isCurrent ? (
          <View style={styles.currentButton}>
            <Text style={styles.currentButtonText}>Actuel</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.selectButton} onPress={onSelect}>
            <Text style={styles.selectButtonText}>Choisir</Text>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
};

export default function ParentSubscriptionScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [currentPlan] = useState("family");
  const { data: paymentMethods = [], isLoading: pmLoading } =
    usePaymentMethods();
  const createPaymentMethod = useCreatePaymentMethod();
  const defaultMethod = useMemo(
    () =>
      paymentMethods.find((pm) => pm.isDefault) ?? paymentMethods[0] ?? null,
    [paymentMethods],
  );
  const [addCardForm, setAddCardForm] = useState<{
    type: "card" | "paypal" | "bank";
    last4: string;
    expiryDate: string;
  } | null>(null);

  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: "error" | "success" | "info" | "warning";
    title: string;
    message: string;
    primaryLabel?: string;
    onPrimaryPress?: () => void;
  } | null>(null);

  const showFeedback = (
    type: "error" | "success" | "info" | "warning",
    title: string,
    message: string,
    opts?: { primaryLabel?: string; onPrimaryPress?: () => void },
  ) => {
    setFeedback({ visible: true, type, title, message, ...opts });
  };
  const closeFeedback = () => setFeedback(null);

  const plans = [
    {
      name: "Basic",
      price: "9\u20AC",
      period: "mois",
      features: ["1 enfant", "5 sessions/mois", "Support email"],
      planId: "basic",
    },
    {
      name: "Family",
      price: "19\u20AC",
      period: "mois",
      features: [
        "3 enfants",
        "15 sessions/mois",
        "Support 24/7",
        "Rapports progression",
      ],
      isPopular: true,
      planId: "family",
    },
    {
      name: "Premium",
      price: "29\u20AC",
      period: "mois",
      features: [
        "Enfants illimités",
        "Sessions illimitées",
        "Tuteurs premium",
        "Support prioritaire",
      ],
      planId: "premium",
    },
  ];

  const handleSelectPlan = (planId: string) => {
    if (planId === currentPlan) return;
    showFeedback(
      "warning",
      "Changer d'abonnement",
      `Voulez-vous passer au plan ${planId} ?`,
      {
        primaryLabel: "Confirmer",
        onPrimaryPress: () => {
          closeFeedback();
          showFeedback("success", "Succès", "Abonnement modifié");
        },
      },
    );
  };

  const handleCancelSubscription = () => {
    showFeedback(
      "warning",
      "Annuler l'abonnement",
      "Êtes-vous sûr de vouloir annuler ?",
      {
        primaryLabel: "Oui",
        onPrimaryPress: () => {
          closeFeedback();
          showFeedback(
            "info",
            "Abonnement annulé",
            "Votre abonnement a été annulé.",
          );
        },
      },
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Boule violette décorative */}
      <View style={styles.purpleBlob} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Abonnement</Text>
          <View style={styles.headerRight}>
            <Crown size={16} color={colors.accent} />
          </View>
        </View>

        {/* Plan actuel */}
        <View style={styles.currentPlanCard}>
          <View style={styles.currentPlanHeader}>
            <View style={styles.currentPlanIcon}>
              <Crown size={20} color={colors.accent} />
            </View>
            <Text style={styles.currentPlanName}>Plan Family</Text>
          </View>
          <Text style={styles.currentPlanPrice}>19\u20AC / mois</Text>
          <View style={styles.currentPlanStats}>
            <View style={styles.currentPlanStat}>
              <Users size={14} color={colors.textSecondary} />
              <Text style={styles.currentPlanStatText}>3 enfants</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.currentPlanStat}>
              <Calendar size={14} color={colors.textSecondary} />
              <Text style={styles.currentPlanStatText}>15 sessions/mois</Text>
            </View>
          </View>
          <Text style={styles.renewalText}>
            Prochain paiement: 15 janv. 2025
          </Text>
        </View>

        {/* Plans disponibles */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Zap size={16} color={colors.accent} />
            <Text style={styles.sectionTitle}>Choisir un plan</Text>
          </View>
          {plans.map((plan, index) => (
            <PlanCard
              key={index}
              {...plan}
              isCurrent={plan.planId === currentPlan}
              onSelect={() => handleSelectPlan(plan.planId)}
              delay={200 + index * 100}
              colors={colors}
            />
          ))}
        </View>

        {/* Moyen de paiement */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <CreditCard size={16} color={colors.accent} />
            <Text style={styles.sectionTitle}>Paiement</Text>
          </View>
          <View style={styles.paymentCard}>
            {pmLoading ? (
              <Text style={styles.cardExpiry}>Chargement...</Text>
            ) : defaultMethod ? (
              <View style={styles.paymentRow}>
                <View style={styles.paymentIcon}>
                  <CreditCard size={16} color={colors.accent} />
                </View>
                <View style={styles.paymentInfo}>
                  <Text style={styles.cardNumber}>
                    {defaultMethod.last4
                      ? `\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 ${defaultMethod.last4}`
                      : defaultMethod.type}
                  </Text>
                  {defaultMethod.expiryDate ? (
                    <Text style={styles.cardExpiry}>
                      Expire {defaultMethod.expiryDate}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity style={styles.changeButton}>
                  <Text style={styles.changeButtonText}>Modifier</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addCardPrompt}
                onPress={() =>
                  setAddCardForm({ type: "card", last4: "", expiryDate: "" })
                }
              >
                <Plus size={16} color={colors.accent} />
                <Text style={styles.addCardPromptText}>
                  Ajouter un moyen de paiement
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {addCardForm && (
            <View style={styles.addCardForm}>
              <View style={styles.addCardTypeRow}>
                {(
                  [
                    { id: "card", label: "Carte" },
                    { id: "paypal", label: "PayPal" },
                    { id: "bank", label: "Banque" },
                  ] as const
                ).map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.addCardTypeOption,
                      addCardForm.type === t.id &&
                        styles.addCardTypeOptionActive,
                    ]}
                    onPress={() =>
                      setAddCardForm((f) => f && { ...f, type: t.id })
                    }
                  >
                    <Text
                      style={[
                        styles.addCardTypeText,
                        addCardForm.type === t.id &&
                          styles.addCardTypeTextActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.addCardInput}
                value={addCardForm.last4}
                onChangeText={(text) =>
                  setAddCardForm(
                    (f) =>
                      f && { ...f, last4: text.replace(/\D/g, "").slice(0, 4) },
                  )
                }
                placeholder="4 derniers chiffres"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={4}
              />
              <TextInput
                style={styles.addCardInput}
                value={addCardForm.expiryDate}
                onChangeText={(text) =>
                  setAddCardForm((f) => f && { ...f, expiryDate: text })
                }
                placeholder="MM/YY"
                placeholderTextColor={colors.textMuted}
                maxLength={5}
              />
              <View style={styles.addCardActions}>
                <TouchableOpacity
                  style={styles.addCardCancel}
                  onPress={() => setAddCardForm(null)}
                >
                  <Text style={styles.addCardCancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addCardSubmit}
                  disabled={createPaymentMethod.isPending}
                  onPress={() => {
                    createPaymentMethod.mutate(
                      {
                        type: addCardForm.type,
                        last4: addCardForm.last4 || undefined,
                        expiryDate: addCardForm.expiryDate || undefined,
                        isDefault: true,
                      },
                      { onSuccess: () => setAddCardForm(null) },
                    );
                  }}
                >
                  <Text style={styles.addCardSubmitText}>
                    {createPaymentMethod.isPending ? "Ajout..." : "Ajouter"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Historique */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Download size={16} color={colors.accent} />
            <Text style={styles.sectionTitle}>Factures</Text>
          </View>
          <View style={styles.invoicesCard}>
            {[
              { date: "1 déc. 2024", amount: "19\u20AC", status: "Payé" },
              { date: "1 nov. 2024", amount: "19\u20AC", status: "Payé" },
              { date: "1 oct. 2024", amount: "19\u20AC", status: "Payé" },
            ].map((invoice, index) => (
              <View key={index}>
                <View style={styles.invoiceRow}>
                  <View>
                    <Text style={styles.invoiceDate}>{invoice.date}</Text>
                    <Text style={styles.invoiceAmount}>{invoice.amount}</Text>
                  </View>
                  <View style={styles.invoiceRight}>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>{invoice.status}</Text>
                    </View>
                    <TouchableOpacity style={styles.downloadButton}>
                      <Download size={14} color={colors.accent} />
                    </TouchableOpacity>
                  </View>
                </View>
                {index < 2 && <View style={styles.divider} />}
              </View>
            ))}
          </View>
        </View>

        {/* Annulation */}
        <View style={styles.cancelSection}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancelSubscription}
          >
            <Text style={styles.cancelButtonText}>
              Annuler l\u2019abonnement
            </Text>
          </TouchableOpacity>
          <Text style={styles.cancelNote}>
            Vous gardez l\u2019accès jusqu\u2019à la fin de la période
          </Text>
        </View>

        {/* Bouton Add source */}
        <TouchableOpacity style={styles.sourceButton}>
          <Text style={styles.sourceButtonText}>
            + Voir toutes les factures
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {feedback && (
        <FeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          primaryLabel={feedback.primaryLabel}
          onPrimaryPress={feedback.onPrimaryPress}
          onDismiss={closeFeedback}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      position: "relative",
    },
    purpleBlob: {
      position: "absolute",
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: colors.accent,
      top: -100,
      right: -100,
      opacity: 0.1,
      zIndex: 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      zIndex: 1,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    headerTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 20,
      color: colors.textPrimary,
    },
    headerRight: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingBottom: 40,
      zIndex: 1,
    },
    currentPlanCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 20,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    currentPlanHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 10,
    },
    currentPlanIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    currentPlanName: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    currentPlanPrice: {
      fontFamily: FONTS.fredoka,
      fontSize: 28,
      color: colors.textPrimary,
      marginBottom: 12,
    },
    currentPlanStats: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      gap: 12,
    },
    currentPlanStat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    currentPlanStatText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statDivider: {
      width: 1,
      height: 12,
      backgroundColor: colors.surfaceTertiary,
    },
    renewalText: {
      fontSize: 12,
      color: colors.textMuted,
    },
    section: {
      marginBottom: 24,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    planCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      position: "relative",
    },
    planCardCurrent: {
      borderColor: colors.accent,
      backgroundColor: colors.accentLight,
    },
    popularBadge: {
      position: "absolute",
      top: 12,
      right: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accent,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    popularText: {
      fontSize: 10,
      fontWeight: "600",
      color: "white",
    },
    planName: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 6,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "baseline",
      marginBottom: 12,
    },
    price: {
      fontFamily: FONTS.fredoka,
      fontSize: 24,
      color: colors.textPrimary,
    },
    period: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    featuresList: {
      gap: 8,
      marginBottom: 16,
    },
    featureRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    checkIcon: {
      width: 20,
      height: 20,
      borderRadius: 6,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    featureText: {
      fontSize: 13,
      color: colors.textSecondary,
      flex: 1,
    },
    selectButton: {
      backgroundColor: colors.accent,
      borderRadius: 30,
      padding: 12,
      alignItems: "center",
    },
    selectButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: "white",
    },
    currentButton: {
      backgroundColor: colors.surface,
      borderRadius: 30,
      padding: 12,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.accent,
    },
    currentButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.accent,
    },
    paymentCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    paymentRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    paymentIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    paymentInfo: {
      flex: 1,
    },
    cardNumber: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    cardExpiry: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    changeButton: {
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    changeButtonText: {
      fontSize: 12,
      color: colors.accent,
      fontWeight: "600",
    },
    addCardPrompt: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
    },
    addCardPromptText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.accent,
    },
    addCardForm: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      marginTop: 10,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      gap: 10,
    },
    addCardTypeRow: {
      flexDirection: "row",
      gap: 8,
    },
    addCardTypeOption: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    addCardTypeOptionActive: {
      backgroundColor: colors.accent,
    },
    addCardTypeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    addCardTypeTextActive: {
      color: "white",
    },
    addCardInput: {
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 10,
      padding: 12,
      fontSize: 14,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    addCardActions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 4,
    },
    addCardCancel: {
      flex: 1,
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 12,
      padding: 12,
      alignItems: "center",
    },
    addCardCancelText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    addCardSubmit: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 12,
      padding: 12,
      alignItems: "center",
    },
    addCardSubmitText: {
      fontSize: 14,
      fontWeight: "600",
      color: "white",
    },
    invoicesCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    invoiceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    invoiceDate: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    invoiceAmount: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    invoiceRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    statusBadge: {
      backgroundColor: "#D1FAE5",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    statusText: {
      fontSize: 11,
      color: "#065F46",
      fontWeight: "600",
    },
    downloadButton: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
    },
    divider: {
      height: 1,
      backgroundColor: colors.surfaceTertiary,
      marginVertical: 4,
    },
    cancelSection: {
      marginBottom: 20,
      alignItems: "center",
    },
    cancelButton: {
      backgroundColor: "#FEF2F2",
      borderRadius: 30,
      padding: 14,
      paddingHorizontal: 24,
      marginBottom: 8,
    },
    cancelButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: "#EF4444",
    },
    cancelNote: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
    },
    sourceButton: {
      backgroundColor: colors.surfaceTertiary,
      paddingVertical: 14,
      borderRadius: 30,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    sourceButtonText: {
      fontSize: 15,
      color: colors.textSecondary,
      fontWeight: "600",
    },
  });
