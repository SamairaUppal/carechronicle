import { useAuth } from "@clerk/clerk-expo";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson } from "@/lib/api";

interface DashboardData {
  conversations: { id: number; title: string; updatedAt: string }[];
  reports: { id: number; fileName: string | null; createdAt: string }[];
  timeline: { id: number; title: string; category: string; eventDate: string }[];
  medications: { id: number; medicationName: string }[];
}

interface UserProfile {
  name: string | null;
  email: string | null;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString([], { month: "short", day: "numeric" });
}

const QUICK_ACTIONS = [
  { label: "New Chat", icon: "chatbubble-outline" as const, color: "#1FADAD", onPress: () => router.push("/(tabs)/chat") },
  { label: "Reports", icon: "document-text-outline" as const, color: "#3B82F6", onPress: () => router.push("/(tabs)/reports") },
  { label: "Medications", icon: "medical-outline" as const, color: "#10B981", onPress: () => router.push("/(tabs)/health") },
  { label: "Timeline", icon: "time-outline" as const, color: "#8B5CF6", onPress: () => router.push("/(tabs)/health") },
];

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: () => apiJson("/api/users/me"),
  });

  const { data: dashboard, isLoading, refetch, isRefetching } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: () => apiJson("/api/dashboard"),
  });

  const firstName = profile?.name?.split(" ")[0] ?? profile?.email?.split("@")[0] ?? "there";

  const styles = makeStyles(colors);

  return (
    <ScrollView
      style={[styles.container, { paddingTop: topPad }]}
      contentContainerStyle={{ paddingBottom: bottomPad + 80 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => { refetch(); qc.invalidateQueries({ queryKey: ["profile"] }); }}
          tintColor={colors.primary}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{getGreeting()},</Text>
          <Text style={styles.name}>{firstName} 👋</Text>
        </View>
        <Pressable
          style={styles.profileBtn}
          onPress={() => router.push("/(tabs)/profile")}
        >
          <Ionicons name="person-circle-outline" size={32} color={colors.primary} />
        </Pressable>
      </View>

      {/* Quick actions */}
      <View style={styles.quickGrid}>
        {QUICK_ACTIONS.map((action) => (
          <Pressable
            key={action.label}
            style={({ pressed }) => [styles.quickCard, pressed && { opacity: 0.75 }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              action.onPress();
            }}
          >
            <View style={[styles.quickIcon, { backgroundColor: action.color + "18" }]}>
              <Ionicons name={action.icon} size={22} color={action.color} />
            </View>
            <Text style={styles.quickLabel}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Recent Conversations */}
      {isLoading ? (
        <View style={styles.loadingWrap}><ActivityIndicator color={colors.primary} /></View>
      ) : (
        <>
          <SectionHeader title="Recent Chats" onSeeAll={() => router.push("/(tabs)/chat")} colors={colors} />
          {!dashboard?.conversations?.length ? (
            <EmptyCard icon="chatbubbles-outline" text="No conversations yet" colors={colors} />
          ) : (
            dashboard.conversations.slice(0, 3).map((c) => (
              <Pressable
                key={c.id}
                style={({ pressed }) => [styles.listCard, pressed && { opacity: 0.75 }]}
                onPress={() => router.push(`/conversation/${c.id}`)}
              >
                <View style={[styles.listIcon, { backgroundColor: colors.primary + "18" }]}>
                  <Ionicons name="chatbubble-outline" size={16} color={colors.primary} />
                </View>
                <Text style={styles.listTitle} numberOfLines={1}>{c.title}</Text>
                <Text style={styles.listDate}>{formatDate(c.updatedAt)}</Text>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </Pressable>
            ))
          )}

          <SectionHeader title="Recent Reports" onSeeAll={() => router.push("/(tabs)/reports")} colors={colors} />
          {!dashboard?.reports?.length ? (
            <EmptyCard icon="document-text-outline" text="No reports yet" colors={colors} />
          ) : (
            dashboard.reports.slice(0, 3).map((r) => (
              <View key={r.id} style={styles.listCard}>
                <View style={[styles.listIcon, { backgroundColor: "#3B82F620" }]}>
                  <Ionicons name="document-text-outline" size={16} color="#3B82F6" />
                </View>
                <Text style={styles.listTitle} numberOfLines={1}>{r.fileName ?? "Medical Report"}</Text>
                <Text style={styles.listDate}>{formatDate(r.createdAt)}</Text>
              </View>
            ))
          )}

          <SectionHeader title="Recent Timeline" onSeeAll={() => router.push("/(tabs)/health")} colors={colors} />
          {!dashboard?.timeline?.length ? (
            <EmptyCard icon="time-outline" text="No health events yet" colors={colors} />
          ) : (
            dashboard.timeline.slice(0, 3).map((t) => (
              <View key={t.id} style={styles.listCard}>
                <View style={[styles.listIcon, { backgroundColor: "#8B5CF620" }]}>
                  <Ionicons name="time-outline" size={16} color="#8B5CF6" />
                </View>
                <Text style={styles.listTitle} numberOfLines={1}>{t.title}</Text>
                <Text style={styles.listDate}>{formatDate(t.eventDate)}</Text>
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

function SectionHeader({
  title, onSeeAll, colors,
}: { title: string; onSeeAll?: () => void; colors: ReturnType<typeof useColors> }) {
  const styles = makeStyles(colors);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <Pressable onPress={onSeeAll}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      )}
    </View>
  );
}

function EmptyCard({
  icon, text, colors,
}: { icon: keyof typeof Ionicons.glyphMap; text: string; colors: ReturnType<typeof useColors> }) {
  const styles = makeStyles(colors);
  return (
    <View style={styles.emptyCard}>
      <Ionicons name={icon} size={20} color={colors.mutedForeground} />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8,
    },
    greeting: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    name: { fontSize: 24, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    profileBtn: { padding: 4 },
    quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16, marginBottom: 16 },
    quickCard: {
      width: "47%", backgroundColor: colors.card, borderRadius: 16,
      padding: 14, gap: 8, borderWidth: 1, borderColor: colors.border,
    },
    quickIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    quickLabel: { fontSize: 13, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    loadingWrap: { paddingVertical: 40, alignItems: "center" },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 8, marginTop: 4 },
    sectionTitle: { fontSize: 16, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    seeAll: { fontSize: 13, color: colors.primary, fontFamily: "Inter_500Medium" },
    listCard: {
      flexDirection: "row", alignItems: "center", gap: 10,
      marginHorizontal: 16, marginBottom: 6,
      backgroundColor: colors.card, borderRadius: 12,
      padding: 12, borderWidth: 1, borderColor: colors.border,
    },
    listIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    listTitle: { flex: 1, fontSize: 14, color: colors.foreground, fontFamily: "Inter_400Regular" },
    listDate: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    emptyCard: {
      flexDirection: "row", alignItems: "center", gap: 8,
      marginHorizontal: 16, marginBottom: 6,
      padding: 14, borderRadius: 12,
      backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });
}
