import { useAuth } from "@clerk/clerk-expo";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson, apiFetch } from "@/lib/api";

interface Conversation {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string | null;
  lastMessageRole?: string | null;
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diff < 604800000) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function ChatTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [creatingNew, setCreatingNew] = useState(false);
  const isWeb = Platform.OS === "web";

  const { data: conversations, isLoading, refetch, isRefetching } = useQuery<Conversation[]>({
    queryKey: ["conversations"],
    queryFn: () => apiJson("/api/conversations"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/conversations/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversations"] }),
  });

  async function handleNewChat() {
    setCreatingNew(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const conv = await apiJson<Conversation>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ title: "New conversation" }),
      });
      qc.invalidateQueries({ queryKey: ["conversations"] });
      router.push(`/conversation/${conv.id}`);
    } catch {
      Alert.alert("Error", "Could not create conversation");
    } finally {
      setCreatingNew(false);
    }
  }

  function handleDelete(id: number, title: string) {
    Alert.alert("Delete conversation", `Delete "${title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          deleteMutation.mutate(id);
        },
      },
    ]);
  }

  const styles = makeStyles(colors);
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Chats</Text>
        <Pressable style={styles.newBtn} onPress={handleNewChat} disabled={creatingNew}>
          {creatingNew
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="add" size={24} color={colors.primary} />}
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={conversations ?? []}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
          }
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={48} color={colors.mutedForeground} />
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptyText}>Tap + to start a new chat with your medical AI</Text>
            </View>
          }
          renderItem={({ item }) => {
            const hasPreview = !!item.lastMessage;
            return (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                onPress={() => router.push(`/conversation/${item.id}`)}
                onLongPress={() => handleDelete(item.id, item.title)}
              >
                <View style={styles.avatar}>
                  <Ionicons name="medical" size={20} color={colors.primary} />
                </View>
                <View style={styles.rowContent}>
                  <View style={styles.rowTop}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.rowDate}>{formatDate(item.updatedAt ?? item.createdAt)}</Text>
                  </View>
                  {hasPreview && (
                    <Text style={styles.rowPreview} numberOfLines={2}>
                      {item.lastMessageRole === "user" ? "You: " : "AI: "}
                      {item.lastMessage}
                    </Text>
                  )}
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} style={{ marginLeft: 4 }} />
              </Pressable>
            );
          }}
        />
      )}

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: bottomPad + 90 }]}
        onPress={handleNewChat}
        disabled={creatingNew}
      >
        {creatingNew
          ? <ActivityIndicator color="#fff" />
          : <Ionicons name="add" size={28} color="#fff" />}
      </Pressable>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    newBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 16, paddingTop: 4 },
    empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 32, fontFamily: "Inter_400Regular" },
    row: {
      flexDirection: "row", alignItems: "center", gap: 12,
      backgroundColor: colors.card, borderRadius: 14,
      borderWidth: 1, borderColor: colors.border,
      marginBottom: 8, paddingHorizontal: 14, paddingVertical: 12,
    },
    rowPressed: { opacity: 0.75 },
    avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary + "18", alignItems: "center", justifyContent: "center", flexShrink: 0 },
    rowContent: { flex: 1, minWidth: 0 },
    rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 3 },
    rowTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    rowDate: { fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", flexShrink: 0 },
    rowPreview: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", lineHeight: 18 },
    fab: { position: "absolute", right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 6 },
  });
}
