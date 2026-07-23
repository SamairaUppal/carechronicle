import { useAuth, useUser } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson, apiFetch } from "@/lib/api";

interface UserProfile {
  id: number;
  name: string | null;
  email: string | null;
}

interface UserSettings {
  language: string;
  theme: string;
}

export default function ProfileTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const { user } = useUser();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);

  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: () => apiJson("/api/users/me"),
  });

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["settings"],
    queryFn: () => apiJson("/api/settings"),
  });

  useEffect(() => {
    if (profile?.name && !editingName) {
      setNameInput(profile.name);
    }
  }, [profile?.name]);

  async function handleSaveName() {
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      await apiFetch("/api/users/name", {
        method: "PUT",
        body: JSON.stringify({ name: nameInput.trim() }),
      });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setEditingName(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Error", "Could not update name");
    } finally {
      setSavingName(false);
    }
  }

  async function handleSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          await signOut();
        },
      },
    ]);
  }

  const displayName = profile?.name ?? user?.emailAddresses?.[0]?.emailAddress ?? "User";
  const email = profile?.email ?? user?.emailAddresses?.[0]?.emailAddress ?? "";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const styles = makeStyles(colors);

  return (
    <ScrollView
      style={[styles.container, { paddingTop: topPad }]}
      contentContainerStyle={{ paddingBottom: bottomPad + 80 }}
    >
      <View style={styles.header}>
        <Text style={styles.heading}>Profile</Text>
      </View>

      {/* Avatar + identity */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        {profileLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />
        ) : editingName ? (
          <View style={styles.nameEditRow}>
            <TextInput
              style={styles.nameInput}
              value={nameInput}
              onChangeText={setNameInput}
              autoFocus
              placeholder="Your name"
              placeholderTextColor={colors.mutedForeground}
            />
            <Pressable style={styles.saveBtn} onPress={handleSaveName} disabled={savingName}>
              {savingName ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="checkmark" size={18} color="#fff" />}
            </Pressable>
            <Pressable style={styles.cancelBtn} onPress={() => { setEditingName(false); setNameInput(profile?.name ?? ""); }}>
              <Ionicons name="close" size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.nameRow} onPress={() => setEditingName(true)}>
            <Text style={styles.name}>{displayName}</Text>
            <Ionicons name="pencil-outline" size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
        <Text style={styles.email}>{email}</Text>
      </View>

      {/* Settings section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <SettingRow
            icon="language-outline"
            label="Language"
            value={settings?.language ?? "English"}
            colors={colors}
          />
          <View style={styles.divider} />
          <SettingRow
            icon="color-palette-outline"
            label="Theme"
            value={settings?.theme ?? "System"}
            colors={colors}
          />
        </View>
      </View>

      {/* App info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <InfoRow icon="information-circle-outline" label="App version" value="1.0.0" colors={colors} />
          <View style={styles.divider} />
          <InfoRow icon="shield-checkmark-outline" label="Data privacy" value="HIPAA aware" colors={colors} />
        </View>
      </View>

      {/* Sign out */}
      <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

function SettingRow({
  icon, label, value, colors,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: ReturnType<typeof useColors> }) {
  const styles = makeStyles(colors);
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
    </View>
  );
}

function InfoRow({
  icon, label, value, colors,
}: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: ReturnType<typeof useColors> }) {
  const styles = makeStyles(colors);
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={20} color={colors.mutedForeground} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    avatarSection: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 20 },
    avatar: {
      width: 80, height: 80, borderRadius: 40,
      backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center", marginBottom: 12,
    },
    avatarText: { fontSize: 28, fontWeight: "700", color: "#fff", fontFamily: "Inter_700Bold" },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
    name: { fontSize: 20, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    email: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    nameEditRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    nameInput: {
      flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: colors.primary,
      paddingHorizontal: 12, color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular",
      backgroundColor: colors.card,
    },
    saveBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    cancelBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" },
    section: { marginHorizontal: 16, marginBottom: 16 },
    sectionTitle: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    divider: { height: 1, backgroundColor: colors.border, marginHorizontal: 16 },
    row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    rowLabel: { flex: 1, fontSize: 15, color: colors.foreground, fontFamily: "Inter_400Regular" },
    rowValue: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    signOutBtn: {
      flexDirection: "row", alignItems: "center", gap: 10,
      marginHorizontal: 16, marginTop: 8,
      backgroundColor: colors.destructive + "14",
      borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: colors.destructive + "30",
    },
    signOutText: { fontSize: 16, color: colors.destructive, fontWeight: "500", fontFamily: "Inter_500Medium" },
  });
}
