import { Ionicons, Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson, apiFetch } from "@/lib/api";

interface ReportEntry {
  id: number;
  fileName: string | null;
  analysisText: string | null;
  createdAt: string;
}

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  default: "document-text-outline",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function ReportCard({
  item,
  onDelete,
  colors,
}: {
  item: ReportEntry;
  onDelete: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  const [expanded, setExpanded] = useState(false);
  const styles = makeStyles(colors);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => setExpanded(!expanded)}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconWrap}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
        </View>
        <View style={styles.cardMeta}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.fileName ?? "Medical Report"}
          </Text>
          <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        </View>
        <Pressable onPress={onDelete} hitSlop={8}>
          <Ionicons name="trash-outline" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Feather
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={colors.mutedForeground}
        />
      </View>
      {expanded && !!item.analysisText && (
        <ScrollView
          style={styles.analysisWrap}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.analysisText}>{item.analysisText}</Text>
        </ScrollView>
      )}
    </Pressable>
  );
}

export default function ReportsTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const { data: reports, isLoading, refetch, isRefetching } = useQuery<ReportEntry[]>({
    queryKey: ["reports"],
    queryFn: () => apiJson("/api/reports/history"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/reports/history/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reports"] }),
  });

  function handleDelete(id: number) {
    Alert.alert("Delete report", "Remove this analysis from your history?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  const styles = makeStyles(colors);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Reports</Text>
      </View>

      {/* Upload prompt */}
      <View style={styles.uploadBanner}>
        <Ionicons name="cloud-upload-outline" size={28} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.uploadTitle}>Upload medical reports</Text>
          <Text style={styles.uploadSub}>
            Use the web app to upload and analyse PDF lab results, prescriptions, and imaging reports.
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Analysis history</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={reports ?? []}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={48} color={colors.mutedForeground} />
              <Text style={styles.emptyTitle}>No reports yet</Text>
              <Text style={styles.emptyText}>Your analysed reports will appear here</Text>
            </View>
          }
          renderItem={({ item }) => (
            <ReportCard
              item={item}
              onDelete={() => handleDelete(item.id)}
              colors={colors}
            />
          )}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8,
    },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    uploadBanner: {
      flexDirection: "row", alignItems: "center", gap: 14,
      marginHorizontal: 16, marginBottom: 16,
      backgroundColor: colors.primary + "12",
      borderRadius: 16, padding: 16,
      borderWidth: 1, borderColor: colors.primary + "30",
    },
    uploadTitle: { fontSize: 14, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    uploadSub: { fontSize: 12, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular", lineHeight: 17 },
    sectionHeader: { paddingHorizontal: 20, marginBottom: 8 },
    sectionTitle: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 16 },
    empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 32, fontFamily: "Inter_400Regular" },
    card: {
      backgroundColor: colors.card, borderRadius: 14,
      borderWidth: 1, borderColor: colors.border,
      marginBottom: 8, padding: 14, overflow: "hidden",
    },
    cardPressed: { opacity: 0.75 },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    iconWrap: {
      width: 38, height: 38, borderRadius: 10,
      backgroundColor: colors.primary + "18",
      alignItems: "center", justifyContent: "center",
    },
    cardMeta: { flex: 1 },
    cardTitle: { fontSize: 14, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    cardDate: { fontSize: 12, color: colors.mutedForeground, marginTop: 1, fontFamily: "Inter_400Regular" },
    analysisWrap: { maxHeight: 200, marginTop: 12 },
    analysisText: { fontSize: 13, color: colors.foreground, lineHeight: 20, fontFamily: "Inter_400Regular" },
  });
}
