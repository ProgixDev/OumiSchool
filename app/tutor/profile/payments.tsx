import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  DollarSign,
  Calendar,
  BookOpen,
  Download,
  Wallet,
  TrendingUp,
} from "lucide-react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { FONTS } from "@/config/fonts";
import { useMyEarnings, useMyRevenue, useMyPayouts } from "@/hooks/api/tutors";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeColors } from "@/constants/theme";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  PAID: { label: "Payé", color: "#10B981", bg: "#10B98115" },
  FAILED: { label: "Échoué", color: "#EF4444", bg: "#EF444415" },
  RECORDED: { label: "Enregistré", color: "#F59E0B", bg: "#F59E0B15" },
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

  const { data: earningsData } = useMyEarnings();
  const { data: revenueData = [], isLoading: revenueLoading } = useMyRevenue();
  const { data: payoutsData = [], isLoading: payoutsLoading } = useMyPayouts();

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

  const earnings = useMemo(() => {
    if (selectedPeriod === "week") {
      return allRevenue
        .filter((r: any) => {
          const date = r.session?.startTime
            ? new Date(r.session.startTime)
            : new Date(r.createdAt);
          return date >= weekStart;
        })
        .reduce((sum: number, r: any) => sum + Number(r.net ?? 0), 0);
    }
    if (selectedPeriod === "month") return earningsData?.thisMonth ?? 0;
    return earningsData?.total ?? 0;
  }, [selectedPeriod, allRevenue, earningsData, weekStart]);

  const sessionCount = allRevenue.filter((r: any) => !!r.session).length;
  const resourceCount = allRevenue.filter(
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
      const filtered = allRevenue.filter((r: any) => {
        const date = r.session?.startTime
          ? new Date(r.session.startTime)
          : r.createdAt
            ? new Date(r.createdAt)
            : null;
        if (!date) return true;
        if (selectedPeriod === "week") return date >= weekStart;
        if (selectedPeriod === "month") {
          const now = new Date();
          return (
            date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear()
          );
        }
        return true;
      });
      const total = filtered.reduce(
        (sum: number, r: any) => sum + Number(r.net ?? 0),
        0,
      );
      const periodLabel =
        selectedPeriod === "week"
          ? "Semaine"
          : selectedPeriod === "month"
            ? "Mois"
            : "Total";
      const rows = filtered
        .map((r: any) => {
          const isResource = !r.session && !!r.resource;
          const label = isResource
            ? (r.resource?.title ?? "Ressource")
            : resolveStudentName(r);
          const date = r.session?.startTime
            ? new Date(r.session.startTime).toLocaleDateString("fr-FR")
            : new Date(r.createdAt).toLocaleDateString("fr-FR");
          return `<tr><td>${date}</td><td>${label}</td><td>+${Number(r.net ?? 0).toFixed(2)} MAD</td></tr>`;
        })
        .join("");
      const html = `<html><head><style>body{font-family:Helvetica,sans-serif;padding:40px;color:#1E293B}h1{color:#6366F1;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #E2E8F0;padding:10px;text-align:left;font-size:13px}th{background:#F8FAFC;font-weight:600}.total{font-weight:bold;font-size:18px;margin-top:20px;color:#10B981}</style></head><body><h1>Relevé de revenus — ${periodLabel}</h1><p>Généré le ${new Date().toLocaleDateString("fr-FR")}</p><table><tr><th>Date</th><th>Description</th><th>Montant</th></tr>${rows || '<tr><td colspan="3" style="text-align:center">Aucun revenu</td></tr>'}</table><p class="total">Total: ${total.toFixed(2)} MAD</p></body></html>`;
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

            <Text style={styles.earningsAmount}>{earnings.toFixed(2)} MAD</Text>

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
                <DollarSign size={16} color={colors.accent} />
                <Text style={styles.sectionTitle}>Revenus récents</Text>
              </View>
            </View>

            {revenueLoading ? (
              <Text style={styles.emptyText}>Chargement...</Text>
            ) : allRevenue.length === 0 ? (
              <View style={styles.emptyState}>
                <DollarSign size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Aucun revenu</Text>
                <Text style={styles.emptyText}>
                  Vos revenus apparaîtront ici
                </Text>
              </View>
            ) : (
              allRevenue.map((revenue: any, index: number) => {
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
                      +{Number(revenue.net ?? 0).toFixed(2)} MAD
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
                  : payout.periodStart && payout.periodEnd
                    ? `${formatDate(payout.periodStart)} - ${formatDate(payout.periodEnd)}`
                    : "—";

                return (
                  <View key={payout.id ?? index} style={styles.payoutRow}>
                    <View style={styles.payoutInfo}>
                      <Text style={styles.payoutMethod}>
                        {payout.method || "Virement bancaire"}
                      </Text>
                      <Text style={styles.payoutDate}>{dateDisplay}</Text>
                    </View>
                    <View style={styles.payoutRight}>
                      <Text style={styles.payoutAmount}>
                        {Number(payout.amount ?? 0).toFixed(2)} MAD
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
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </Animated.View>

        {/* PDF Export */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)}>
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

        <Text style={styles.versionText}>Les montants sont en MAD</Text>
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
  });
