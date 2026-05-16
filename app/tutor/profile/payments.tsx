import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Euro,
  Calendar,
  BookOpen,
  Download,
  Wallet,
  TrendingUp,
  Banknote,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  ExternalLink,
  Send,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";

import { FONTS } from "@/config/fonts";
import {
  useMyEarnings,
  useMyRevenue,
  useMyPayouts,
  useMyPayoutMethods,
  useCreatePayoutMethod,
  useDeletePayoutMethod,
} from "@/hooks/api/tutors";
import {
  useMyBalance,
  useStripeConnectStatus,
  useStartStripeOnboarding,
  useRequestPayout,
  useCancelMyPayout,
} from "@/hooks/api/payouts";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";
import { tutorKeys } from "@/hooks/api/tutors/keys";
import { payoutsKeys } from "@/hooks/api/payouts/keys";
import { useQueryClient } from "@tanstack/react-query";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  PAID: { label: "Payé", color: "#10B981", bg: "#10B98115" },
  FAILED: { label: "Échoué", color: "#EF4444", bg: "#EF444415" },
  RECORDED: { label: "Enregistré", color: "#F59E0B", bg: "#F59E0B15" },
  PENDING: { label: "En attente", color: "#F97316", bg: "#F9731615" },
  PROCESSING: { label: "En cours", color: "#3B82F6", bg: "#3B82F615" },
  CANCELLED: { label: "Annulé", color: "#6B7280", bg: "#6B728015" },
};

const PAYOUT_TYPE_LABELS: Record<string, string> = {
  stripe_connect: "Stripe Connect",
  paypal: "PayPal",
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function resolveStudentName(revenue: any): string {
  if (revenue.session?.child?.name) return revenue.session.child.name;
  const u = revenue.session?.child?.user;
  if (u?.firstName || u?.lastName)
    return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return "Élève";
}

export default function TutorPaymentsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [selectedPeriod, setSelectedPeriod] = useState<
    "week" | "month" | "total"
  >("month");
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [addPayoutForm, setAddPayoutForm] = useState<{
    type: "stripe_connect" | "paypal";
    label: string;
    paypalEmail: string;
    isDefault: boolean;
  } | null>(null);
  const [requestMethodId, setRequestMethodId] = useState<string | null>(null);

  const qc = useQueryClient();
  const { data: earningsData } = useMyEarnings();
  const { data: revenueData = [], isLoading: revenueLoading } = useMyRevenue();
  const { data: payoutsData = [], isLoading: payoutsLoading } = useMyPayouts();
  const { data: payoutMethods = [], isLoading: payoutMethodsLoading } =
    useMyPayoutMethods();
  const { data: balance } = useMyBalance();
  const { data: stripeStatus } = useStripeConnectStatus();
  const createPayoutMethod = useCreatePayoutMethod();
  const deletePayoutMethod = useDeletePayoutMethod();
  const startStripeOnboarding = useStartStripeOnboarding();
  const requestPayout = useRequestPayout();
  const cancelMyPayout = useCancelMyPayout();

  const weekStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  }, []);

  const allRevenue = useMemo(
    () => (Array.isArray(revenueData) ? revenueData : []),
    [revenueData],
  );
  const allPayouts = Array.isArray(payoutsData) ? payoutsData : [];

  const filteredRevenue = useMemo(() => {
    if (selectedPeriod === "total") return allRevenue;
    if (selectedPeriod === "week") {
      return allRevenue.filter((r: any) => {
        const date = r.session?.startTime
          ? new Date(r.session.startTime)
          : new Date(r.createdAt);
        return date >= weekStart;
      });
    }
    // month
    const now = new Date();
    return allRevenue.filter((r: any) => {
      const date = r.session?.startTime
        ? new Date(r.session.startTime)
        : new Date(r.createdAt);
      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    });
  }, [selectedPeriod, allRevenue, weekStart]);

  const earnings = useMemo(() => {
    if (selectedPeriod === "month") return earningsData?.thisMonth ?? 0;
    if (selectedPeriod === "total") return earningsData?.total ?? 0;
    return filteredRevenue.reduce(
      (sum: number, r: any) => sum + Number(r.net ?? 0),
      0,
    );
  }, [selectedPeriod, filteredRevenue, earningsData]);

  const sessionCount = filteredRevenue.filter((r: any) => !!r.session).length;
  const resourceCount = filteredRevenue.filter(
    (r: any) => !r.session && !!r.resource,
  ).length;

  const periods = [
    { id: "week" as const, label: "Semaine" },
    { id: "month" as const, label: "Mois" },
    { id: "total" as const, label: "Total" },
  ];

  const generateAndSharePdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const total = filteredRevenue.reduce(
        (sum: number, r: any) => sum + Number(r.net ?? 0),
        0,
      );
      const periodLabel =
        selectedPeriod === "week"
          ? "Semaine"
          : selectedPeriod === "month"
            ? "Mois"
            : "Total";
      const rows = filteredRevenue
        .map((r: any) => {
          const isResource = !r.session && !!r.resource;
          const label = isResource
            ? (r.resource?.title ?? "Ressource")
            : resolveStudentName(r);
          const date = r.session?.startTime
            ? new Date(r.session.startTime).toLocaleDateString("fr-FR")
            : new Date(r.createdAt).toLocaleDateString("fr-FR");
          return `<tr><td>${date}</td><td>${label}</td><td>+${Number(r.net ?? 0).toFixed(2)} €</td></tr>`;
        })
        .join("");
      const html = `<html><head><style>body{font-family:Helvetica,sans-serif;padding:40px;color:#1E293B}h1{color:#6366F1;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #E2E8F0;padding:10px;text-align:left;font-size:13px}th{background:#F8FAFC;font-weight:600}.total{font-weight:bold;font-size:18px;margin-top:20px;color:#10B981}</style></head><body><h1>Relevé de revenus — ${periodLabel}</h1><p>Généré le ${new Date().toLocaleDateString("fr-FR")}</p><table><tr><th>Date</th><th>Description</th><th>Montant</th></tr>${rows || '<tr><td colspan="3" style="text-align:center">Aucun revenu</td></tr>'}</table><p class="total">Total: ${total.toFixed(2)} €</p></body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: "Relevé de revenus",
      });
    } catch (err) {
      console.error("[pdf export]", err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.purpleBlob} />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Revenus</Text>
        <View style={styles.headerRight}>
          <TrendingUp size={16} color={colors.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Earnings Summary */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <View style={styles.earningsCard}>
            <View style={styles.periodSelector}>
              {periods.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.periodOption,
                    selectedPeriod === p.id && styles.periodOptionActive,
                  ]}
                  onPress={() => setSelectedPeriod(p.id)}
                >
                  <Text
                    style={[
                      styles.periodText,
                      selectedPeriod === p.id && styles.periodTextActive,
                    ]}
                  >
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.earningsAmount}>{earnings.toFixed(2)} €</Text>

            <View style={styles.earningsStats}>
              <View
                style={[styles.earningsStat, { backgroundColor: "#3B82F615" }]}
              >
                <Calendar size={12} color="#3B82F6" />
                <Text style={[styles.earningsStatText, { color: "#3B82F6" }]}>
                  Séances: {sessionCount}
                </Text>
              </View>
              <View
                style={[styles.earningsStat, { backgroundColor: "#10B98115" }]}
              >
                <BookOpen size={12} color="#10B981" />
                <Text style={[styles.earningsStatText, { color: "#10B981" }]}>
                  Ressources: {resourceCount}
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Revenue List */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Euro size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Revenus récents</Text>
              </View>
            </View>

            {revenueLoading ? (
              <Text style={styles.emptyText}>Chargement...</Text>
            ) : filteredRevenue.length === 0 ? (
              <View style={styles.emptyState}>
                <Euro size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Aucun revenu</Text>
                <Text style={styles.emptyText}>
                  Vos revenus apparaîtront ici
                </Text>
              </View>
            ) : (
              filteredRevenue.map((revenue: any, index: number) => {
                const isResource = !revenue.session && !!revenue.resource;
                const label = isResource
                  ? (revenue.resource?.title ?? "Ressource")
                  : resolveStudentName(revenue);
                const date = revenue.session?.startTime
                  ? formatDate(revenue.session.startTime)
                  : formatDate(revenue.createdAt);
                const iconColor = isResource ? "#10B981" : "#3B82F6";
                const Icon = isResource ? BookOpen : Calendar;

                return (
                  <View key={revenue.id ?? index} style={styles.revenueRow}>
                    <View
                      style={[
                        styles.revenueIcon,
                        { backgroundColor: iconColor + "15" },
                      ]}
                    >
                      <Icon size={14} color={iconColor} />
                    </View>
                    <View style={styles.revenueInfo}>
                      <Text style={styles.revenueLabel} numberOfLines={1}>
                        {label}
                      </Text>
                      <Text style={styles.revenueDate}>{date}</Text>
                    </View>
                    <Text style={styles.revenueAmount}>
                      +{Number(revenue.net ?? 0).toFixed(2)} €
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </Animated.View>

        {/* Payouts */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Wallet size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Versements</Text>
              </View>
            </View>

            {payoutsLoading ? (
              <Text style={styles.emptyText}>Chargement...</Text>
            ) : allPayouts.length === 0 ? (
              <View style={styles.emptyState}>
                <Wallet size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Aucun versement</Text>
                <Text style={styles.emptyText}>
                  Vos versements apparaîtront ici
                </Text>
              </View>
            ) : (
              allPayouts.map((payout: any, index: number) => {
                const statusConf =
                  STATUS_CONFIG[payout.status] || STATUS_CONFIG.RECORDED;
                const dateDisplay = payout.paidAt
                  ? formatDate(payout.paidAt)
                  : payout.requestedAt
                    ? formatDate(payout.requestedAt)
                    : payout.periodStart && payout.periodEnd
                      ? `${formatDate(payout.periodStart)} - ${formatDate(payout.periodEnd)}`
                      : "—";
                const providerLabel =
                  payout.method?.label ??
                  (payout.provider === "stripe"
                    ? "Stripe Connect"
                    : payout.provider === "paypal"
                      ? "PayPal"
                      : (payout.reference ?? "Versement"));
                const canCancel = payout.status === "PENDING";

                return (
                  <View key={payout.id ?? index} style={styles.payoutRow}>
                    <View style={styles.payoutInfo}>
                      <Text style={styles.payoutMethod}>{providerLabel}</Text>
                      <Text style={styles.payoutDate}>{dateDisplay}</Text>
                      {payout.failureReason ? (
                        <Text
                          style={[
                            styles.payoutDate,
                            { color: "#EF4444", marginTop: 2 },
                          ]}
                          numberOfLines={2}
                        >
                          {payout.failureReason}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.payoutRight}>
                      <Text style={styles.payoutAmount}>
                        {Number(payout.amount ?? 0).toFixed(2)} €
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: statusConf.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: statusConf.color },
                          ]}
                        >
                          {statusConf.label}
                        </Text>
                      </View>
                      {canCancel ? (
                        <TouchableOpacity
                          onPress={() => cancelMyPayout.mutate(payout.id)}
                          style={{ marginTop: 6 }}
                        >
                          <Text
                            style={{
                              color: "#EF4444",
                              fontSize: 11,
                              fontFamily: FONTS.secondary,
                            }}
                          >
                            Annuler
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </Animated.View>

        {/* Stripe Connect + Request Payout */}
        <Animated.View entering={FadeInDown.delay(320).duration(400)}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Send size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Demander un versement</Text>
              </View>
            </View>

            {/* Stripe Connect status card */}
            <View style={styles.connectCard}>
              <View style={styles.connectCardHeader}>
                <Text style={styles.connectCardTitle}>Compte Stripe</Text>
                {stripeStatus?.status === "active" ? (
                  <View
                    style={[
                      styles.defaultBadge,
                      { backgroundColor: "#10B98120" },
                    ]}
                  >
                    <Check size={12} color="#10B981" />
                    <Text
                      style={[styles.defaultBadgeText, { color: "#10B981" }]}
                    >
                      Vérifié
                    </Text>
                  </View>
                ) : stripeStatus?.status ? (
                  <View
                    style={[
                      styles.defaultBadge,
                      { backgroundColor: "#F9731620" },
                    ]}
                  >
                    <AlertCircle size={12} color="#F97316" />
                    <Text
                      style={[styles.defaultBadgeText, { color: "#F97316" }]}
                    >
                      {stripeStatus.status === "pending"
                        ? "Incomplet"
                        : stripeStatus.status === "restricted"
                          ? "Restreint"
                          : "Rejeté"}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.connectCardHint}>
                {stripeStatus?.status === "active"
                  ? "Votre compte est prêt à recevoir des virements."
                  : "Terminez l'intégration pour activer les versements via Stripe."}
              </Text>
              {stripeStatus?.status !== "active" ? (
                <TouchableOpacity
                  style={styles.submitButton}
                  disabled={startStripeOnboarding.isPending}
                  onPress={async () => {
                    try {
                      const { url } = await startStripeOnboarding.mutateAsync();
                      await WebBrowser.openAuthSessionAsync(
                        url,
                        "oumischool://tutor/profile/payments",
                      );
                      qc.invalidateQueries({
                        queryKey: payoutsKeys.stripeStatus(),
                      });
                      qc.invalidateQueries({ queryKey: tutorKeys.all });
                    } catch {
                      /* noop */
                    }
                  }}
                >
                  <ExternalLink size={14} color="#fff" />
                  <Text style={styles.submitButtonText}>
                    {startStripeOnboarding.isPending
                      ? "Ouverture..."
                      : "Configurer Stripe"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Balance */}
            <View style={styles.balanceCard}>
              <View style={styles.balanceRow}>
                <Text style={styles.balanceLabel}>Solde disponible</Text>
                <Text style={styles.balanceValue}>
                  {balance ? `${(balance.available / 100).toFixed(2)} €` : "—"}
                </Text>
              </View>
              {balance && balance.pending > 0 ? (
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceHint}>En cours de versement</Text>
                  <Text style={styles.balanceHint}>
                    {(balance.pending / 100).toFixed(2)} €
                  </Text>
                </View>
              ) : null}
              <Text style={styles.balanceHint}>
                Minimum :{" "}
                {balance
                  ? `${(balance.minThreshold / 100).toFixed(0)} €`
                  : "50 €"}{" "}
                · Délai de rétention : {balance?.holdDays ?? 7} jours
              </Text>
            </View>

            {/* Method picker + request button */}
            {payoutMethods.length === 0 ? (
              <Text style={styles.emptyText}>
                Ajoutez d&apos;abord un moyen de versement ci-dessous.
              </Text>
            ) : (
              <>
                <View style={styles.typeSelector}>
                  {payoutMethods.map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.typeOption,
                        requestMethodId === m.id && styles.typeOptionActive,
                      ]}
                      onPress={() => setRequestMethodId(m.id)}
                    >
                      <Text
                        style={[
                          styles.typeOptionText,
                          requestMethodId === m.id &&
                            styles.typeOptionTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  style={styles.submitButton}
                  disabled={
                    !requestMethodId ||
                    !balance ||
                    balance.available < balance.minThreshold ||
                    requestPayout.isPending
                  }
                  onPress={() => {
                    if (!requestMethodId) return;
                    requestPayout.mutate(requestMethodId, {
                      onSuccess: () => setRequestMethodId(null),
                    });
                  }}
                >
                  <Send size={14} color="#fff" />
                  <Text style={styles.submitButtonText}>
                    {requestPayout.isPending
                      ? "Envoi..."
                      : balance && balance.available < balance.minThreshold
                        ? `Solde minimum : ${(balance.minThreshold / 100).toFixed(0)} €`
                        : "Demander le versement"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </Animated.View>

        {/* Payout Methods */}
        <Animated.View entering={FadeInDown.delay(350).duration(400)}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleContainer}>
                <Banknote size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Moyens de versement</Text>
              </View>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() =>
                  setAddPayoutForm((f) =>
                    f
                      ? null
                      : {
                          type: "paypal",
                          label: "",
                          paypalEmail: "",
                          isDefault: false,
                        },
                  )
                }
              >
                <Plus size={14} color={colors.accent} />
                <Text style={styles.addButtonText}>Ajouter</Text>
              </TouchableOpacity>
            </View>

            {payoutMethodsLoading ? (
              <Text style={styles.emptyText}>Chargement...</Text>
            ) : payoutMethods.length === 0 && !addPayoutForm ? (
              <View style={styles.emptyState}>
                <Banknote size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Aucun moyen de versement</Text>
                <Text style={styles.emptyText}>
                  Ajoutez un compte pour recevoir vos paiements
                </Text>
              </View>
            ) : (
              payoutMethods.map((method) => (
                <View key={method.id} style={styles.payoutMethodRow}>
                  <View style={styles.payoutMethodIcon}>
                    <Banknote size={14} color={colors.accent} />
                  </View>
                  <View style={styles.payoutMethodInfo}>
                    <Text style={styles.payoutMethodLabel}>{method.label}</Text>
                    <Text style={styles.payoutMethodType}>
                      {PAYOUT_TYPE_LABELS[method.type] ?? method.type}
                    </Text>
                  </View>
                  {method.isDefault && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>Par défaut</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    onPress={() => deletePayoutMethod.mutate(method.id)}
                    style={styles.deleteButton}
                  >
                    <Trash2 size={14} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))
            )}

            {addPayoutForm && (
              <View style={styles.addForm}>
                <Text style={styles.addFormLabel}>Type de versement</Text>
                <View style={styles.typeSelector}>
                  <TouchableOpacity
                    style={[
                      styles.typeOption,
                      addPayoutForm.type === "paypal" &&
                        styles.typeOptionActive,
                    ]}
                    onPress={() =>
                      setAddPayoutForm((f) => f && { ...f, type: "paypal" })
                    }
                  >
                    <Text
                      style={[
                        styles.typeOptionText,
                        addPayoutForm.type === "paypal" &&
                          styles.typeOptionTextActive,
                      ]}
                    >
                      PayPal
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.typeOption,
                      addPayoutForm.type === "stripe_connect" &&
                        styles.typeOptionActive,
                    ]}
                    onPress={() =>
                      setAddPayoutForm(
                        (f) => f && { ...f, type: "stripe_connect" },
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.typeOptionText,
                        addPayoutForm.type === "stripe_connect" &&
                          styles.typeOptionTextActive,
                      ]}
                    >
                      Stripe Connect
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.addFormLabel}>Libellé</Text>
                <TextInput
                  style={styles.textInput}
                  value={addPayoutForm.label}
                  onChangeText={(text) =>
                    setAddPayoutForm((f) => f && { ...f, label: text })
                  }
                  placeholder="Ex: Compte principal"
                  placeholderTextColor={colors.textMuted}
                />

                {addPayoutForm.type === "paypal" ? (
                  <>
                    <Text style={styles.addFormLabel}>Email PayPal</Text>
                    <TextInput
                      style={styles.textInput}
                      value={addPayoutForm.paypalEmail}
                      onChangeText={(text) =>
                        setAddPayoutForm(
                          (f) => f && { ...f, paypalEmail: text },
                        )
                      }
                      placeholder="vous@exemple.com"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </>
                ) : (
                  <Text
                    style={[styles.addFormLabel, { color: colors.textMuted }]}
                  >
                    {stripeStatus?.status === "active"
                      ? "Votre compte Stripe vérifié sera utilisé."
                      : "Terminez d'abord l'intégration Stripe ci-dessus."}
                  </Text>
                )}

                <View style={styles.defaultRow}>
                  <Text style={styles.addFormLabel}>Par défaut</Text>
                  <Switch
                    value={addPayoutForm.isDefault}
                    onValueChange={(val) =>
                      setAddPayoutForm((f) => f && { ...f, isDefault: val })
                    }
                    trackColor={{ true: colors.accent }}
                  />
                </View>
                <TouchableOpacity
                  style={styles.submitButton}
                  disabled={(() => {
                    if (!addPayoutForm.label.trim()) return true;
                    if (createPayoutMethod.isPending) return true;
                    if (addPayoutForm.type === "stripe_connect") {
                      return stripeStatus?.status !== "active";
                    }
                    // paypal
                    const email = addPayoutForm.paypalEmail.trim();
                    return !email || !/^\S+@\S+\.\S+$/.test(email);
                  })()}
                  onPress={() => {
                    if (!addPayoutForm.label.trim()) return;
                    const body =
                      addPayoutForm.type === "stripe_connect"
                        ? {
                            type: "stripe_connect" as const,
                            label: addPayoutForm.label.trim(),
                            isDefault: addPayoutForm.isDefault,
                          }
                        : {
                            type: "paypal" as const,
                            label: addPayoutForm.label.trim(),
                            accountDetails: {
                              email: addPayoutForm.paypalEmail.trim(),
                            },
                            isDefault: addPayoutForm.isDefault,
                          };
                    createPayoutMethod.mutate(body, {
                      onSuccess: () => setAddPayoutForm(null),
                    });
                  }}
                >
                  <Text style={styles.submitButtonText}>
                    {createPayoutMethod.isPending ? "Ajout..." : "Confirmer"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Animated.View>

        {/* PDF Export */}
        <Animated.View entering={FadeInDown.delay(450).duration(400)}>
          <TouchableOpacity
            style={styles.exportButton}
            onPress={generateAndSharePdf}
            disabled={isGeneratingPdf}
          >
            {isGeneratingPdf ? (
              <Text style={styles.exportButtonText}>Génération...</Text>
            ) : (
              <>
                <Download size={18} color={colors.accent} />
                <Text style={styles.exportButtonText}>
                  Télécharger le relevé
                </Text>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>

        <Text style={styles.versionText}>Les montants sont en euros</Text>
      </ScrollView>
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
      gap: 16,
    },

    // Earnings card
    earningsCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    periodSelector: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 20,
      alignSelf: "stretch",
    },
    periodOption: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    periodOptionActive: {
      backgroundColor: colors.accent,
    },
    periodText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    periodTextActive: {
      color: "white",
    },
    earningsAmount: {
      fontFamily: FONTS.fredoka,
      fontSize: 36,
      color: colors.textPrimary,
      marginBottom: 16,
    },
    earningsStats: {
      flexDirection: "row",
      gap: 10,
    },
    earningsStat: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
    },
    earningsStatText: {
      fontSize: 12,
      fontWeight: "600",
    },

    // Sections
    section: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
    },

    // Revenue rows
    revenueRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    revenueIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    revenueInfo: {
      flex: 1,
    },
    revenueLabel: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    revenueDate: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    revenueAmount: {
      fontSize: 14,
      fontWeight: "600",
      color: "#10B981",
    },

    // Payout rows
    payoutRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    payoutInfo: {
      flex: 1,
    },
    payoutMethod: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    payoutDate: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    payoutRight: {
      alignItems: "flex-end",
      gap: 4,
    },
    payoutAmount: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: "600",
    },

    // Add button
    addButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
    },
    addButtonText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.accent,
    },

    // Payout method rows
    payoutMethodRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceTertiary,
    },
    payoutMethodIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.accentLight,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    payoutMethodInfo: {
      flex: 1,
    },
    payoutMethodLabel: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.textPrimary,
      marginBottom: 2,
    },
    payoutMethodType: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    defaultBadge: {
      backgroundColor: colors.accentLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      marginRight: 8,
    },
    defaultBadgeText: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.accent,
    },
    deleteButton: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: "#FEF2F2",
      justifyContent: "center",
      alignItems: "center",
    },

    // Add form
    addForm: {
      marginTop: 12,
      gap: 8,
    },
    addFormLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    typeSelector: {
      flexDirection: "row",
      gap: 8,
    },
    typeOption: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceTertiary,
      alignItems: "center",
    },
    typeOptionActive: {
      backgroundColor: colors.accent,
    },
    typeOptionText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    typeOptionTextActive: {
      color: "white",
    },
    textInput: {
      backgroundColor: colors.surfaceTertiary,
      borderRadius: 10,
      padding: 12,
      fontSize: 14,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    defaultRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    submitButton: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      padding: 12,
      alignItems: "center",
      marginTop: 4,
    },
    submitButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: "white",
    },

    // Export
    exportButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.surfaceTertiary,
    },
    exportButtonText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.accent,
    },

    // Empty
    emptyState: {
      alignItems: "center",
      paddingVertical: 24,
      gap: 8,
    },
    emptyTitle: {
      fontFamily: FONTS.fredoka,
      fontSize: 16,
      color: colors.textPrimary,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },
    versionText: {
      fontSize: 11,
      color: colors.textMuted,
      textAlign: "center",
      marginTop: 8,
    },
    connectCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
      marginBottom: 12,
    },
    connectCardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    connectCardTitle: {
      fontSize: 14,
      fontFamily: FONTS.secondary,
      fontWeight: "600",
      color: colors.textPrimary,
    },
    connectCardHint: {
      fontSize: 12,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    balanceCard: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 6,
      marginBottom: 12,
    },
    balanceRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    balanceLabel: {
      fontSize: 13,
      fontFamily: FONTS.secondary,
      color: colors.textSecondary,
    },
    balanceValue: {
      fontSize: 18,
      fontFamily: FONTS.fredoka,
      color: colors.textPrimary,
    },
    balanceHint: {
      fontSize: 11,
      fontFamily: FONTS.secondary,
      color: colors.textMuted,
    },
  });
