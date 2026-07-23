import { useAuth, useUser } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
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
import { useTheme, type ThemeMode } from "@/context/ThemeContext";
import { apiJson, apiFetch } from "@/lib/api";

const LANGUAGES = [
  { code: "en", native: "English", flag: "🇺🇸" },
  { code: "hi", native: "हिन्दी", flag: "🇮🇳" },
  { code: "es", native: "Español", flag: "🇪🇸" },
  { code: "zh", native: "中文", flag: "🇨🇳" },
];

interface UserProfile { id: number; name: string | null; email: string | null; }
interface UserSettings { preferredLanguage: string; theme: string; }

export default function ProfileTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const { user } = useUser();
  const { themeMode, setThemeMode } = useTheme();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  // Display name
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);

  // Email change
  const [showEmailChange, setShowEmailChange] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "sending" | "verify" | "done">("idle");
  const [verifyCode, setVerifyCode] = useState("");
  const [pendingEmailObj, setPendingEmailObj] = useState<any>(null);
  const [emailError, setEmailError] = useState("");

  // Preferences
  const [prefLang, setPrefLang] = useState("en");
  const [prefTheme, setPrefTheme] = useState<"light" | "dark">("light");
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedPrefs, setSavedPrefs] = useState(false);

  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: () => apiJson("/api/users/me"),
  });

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["settings"],
    queryFn: () => apiJson("/api/settings"),
  });

  useEffect(() => {
    if (profile?.name && !editingName) setNameInput(profile.name);
  }, [profile?.name]);

  useEffect(() => {
    if (settings) {
      if (settings.preferredLanguage) setPrefLang(settings.preferredLanguage);
      if (settings.theme === "light" || settings.theme === "dark") {
        setPrefTheme(settings.theme);
      }
    }
  }, [settings]);

  async function handleSaveName() {
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      await apiFetch("/api/users/name", { method: "PUT", body: JSON.stringify({ name: nameInput.trim() }) });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setEditingName(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch { Alert.alert("Error", "Could not update name"); }
    finally { setSavingName(false); }
  }

  async function handleSendEmailCode() {
    if (!user || !newEmail.trim()) return;
    setEmailStep("sending");
    setEmailError("");
    try {
      const emailObj = await user.createEmailAddress({ email: newEmail.trim() });
      await emailObj.prepareVerification({ strategy: "email_code" });
      setPendingEmailObj(emailObj);
      setEmailStep("verify");
    } catch (e: any) {
      setEmailError(e?.errors?.[0]?.message ?? "Failed to send code.");
      setEmailStep("idle");
    }
  }

  async function handleVerifyEmail() {
    if (!pendingEmailObj) return;
    setEmailError("");
    try {
      await pendingEmailObj.attemptVerification({ code: verifyCode });
      await user!.update({ primaryEmailAddressId: pendingEmailObj.id });
      setEmailStep("done");
      setNewEmail("");
      setVerifyCode("");
      setPendingEmailObj(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["profile"] });
    } catch (e: any) {
      setEmailError(e?.errors?.[0]?.message ?? "Invalid code. Please try again.");
    }
  }

  async function handleSavePreferences() {
    setSavingPrefs(true);
    setSavedPrefs(false);
    try {
      await apiFetch("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ preferredLanguage: prefLang, theme: prefTheme }),
      });
      setThemeMode(prefTheme as ThemeMode);
      qc.invalidateQueries({ queryKey: ["settings"] });
      setSavedPrefs(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => setSavedPrefs(false), 2500);
    } catch { Alert.alert("Error", "Could not save preferences"); }
    finally { setSavingPrefs(false); }
  }

  async function handleSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        await signOut();
      }},
    ]);
  }

  const displayName = profile?.name ?? user?.emailAddresses?.[0]?.emailAddress ?? "User";
  const currentEmail = user?.primaryEmailAddress?.emailAddress ?? profile?.email ?? "";
  const initials = displayName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const styles = makeStyles(colors);

  return (
    <ScrollView
      style={[styles.container, { paddingTop: topPad }]}
      contentContainerStyle={{ paddingBottom: bottomPad + 80 }}
    >
      <View style={styles.pageHeader}>
        <Text style={styles.heading}>Profile & Settings</Text>
      </View>

      {/* Avatar */}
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
              {savingName
                ? <ActivityIndicator color="#fff" size="small" />
                : <Ionicons name="checkmark" size={18} color="#fff" />}
            </Pressable>
            <Pressable
              style={styles.cancelBtn}
              onPress={() => { setEditingName(false); setNameInput(profile?.name ?? ""); }}
            >
              <Ionicons name="close" size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.nameRow} onPress={() => setEditingName(true)}>
            <Text style={styles.name}>{displayName}</Text>
            <Ionicons name="pencil-outline" size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
        <Text style={styles.emailDisplay}>{currentEmail}</Text>
      </View>

      {/* Account section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          {/* Current email */}
          <View style={styles.row}>
            <Ionicons name="mail-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Email address</Text>
              <Text style={styles.rowValue}>{currentEmail}</Text>
            </View>
            <Pressable onPress={() => setShowEmailChange(!showEmailChange)}>
              <Text style={[styles.rowAction, { color: colors.primary }]}>
                {showEmailChange ? "Cancel" : "Change"}
              </Text>
            </Pressable>
          </View>

          {/* Email change flow */}
          {showEmailChange && (
            <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
              <View style={styles.divider} />
              {emailStep === "done" ? (
                <View style={styles.successRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                  <Text style={[styles.rowValue, { color: "#10B981" }]}>Email updated!</Text>
                </View>
              ) : emailStep === "verify" ? (
                <>
                  <Text style={styles.helperText}>
                    Code sent to <Text style={{ fontFamily: "Inter_600SemiBold" }}>{newEmail}</Text>
                  </Text>
                  {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
                  <View style={styles.inlineRow}>
                    <TextInput
                      style={[styles.inlineInput, { flex: 1 }]}
                      value={verifyCode}
                      onChangeText={setVerifyCode}
                      placeholder="6-digit code"
                      placeholderTextColor={colors.mutedForeground}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                    <Pressable
                      style={[styles.inlineBtn, !verifyCode && { opacity: 0.5 }]}
                      onPress={handleVerifyEmail}
                      disabled={!verifyCode}
                    >
                      <Text style={styles.inlineBtnText}>Verify</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.helperText}>Enter your new email address:</Text>
                  {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
                  <View style={styles.inlineRow}>
                    <TextInput
                      style={[styles.inlineInput, { flex: 1 }]}
                      value={newEmail}
                      onChangeText={setNewEmail}
                      placeholder="new@email.com"
                      placeholderTextColor={colors.mutedForeground}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    <Pressable
                      style={[styles.inlineBtn, (!newEmail.trim() || emailStep === "sending") && { opacity: 0.5 }]}
                      onPress={handleSendEmailCode}
                      disabled={!newEmail.trim() || emailStep === "sending"}
                    >
                      <Text style={styles.inlineBtnText}>
                        {emailStep === "sending" ? "Sending…" : "Send Code"}
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          {/* Language */}
          <View style={{ padding: 16, gap: 10 }}>
            <View style={styles.prefLabelRow}>
              <Ionicons name="language-outline" size={18} color={colors.primary} />
              <Text style={styles.prefLabel}>Language</Text>
            </View>
            <View style={styles.langGrid}>
              {LANGUAGES.map((l) => (
                <Pressable
                  key={l.code}
                  style={[styles.langChip, prefLang === l.code && styles.langChipActive]}
                  onPress={() => { setPrefLang(l.code); Haptics.selectionAsync(); }}
                >
                  <Text style={styles.langFlag}>{l.flag}</Text>
                  <Text style={[styles.langText, prefLang === l.code && { color: colors.primary }]}>
                    {l.native}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.divider} />

          {/* Theme */}
          <View style={{ padding: 16, gap: 10 }}>
            <View style={styles.prefLabelRow}>
              <Ionicons name="color-palette-outline" size={18} color={colors.primary} />
              <Text style={styles.prefLabel}>Theme</Text>
            </View>
            <View style={styles.themeRow}>
              {(["light", "dark"] as const).map((t) => (
                <Pressable
                  key={t}
                  style={[styles.themeChip, prefTheme === t && styles.themeChipActive]}
                  onPress={() => { setPrefTheme(t); Haptics.selectionAsync(); }}
                >
                  <Ionicons
                    name={t === "light" ? "sunny-outline" : "moon-outline"}
                    size={16}
                    color={prefTheme === t ? colors.primary : colors.mutedForeground}
                  />
                  <Text style={[styles.themeText, prefTheme === t && { color: colors.primary }]}>
                    {t === "light" ? "Light" : "Dark"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
            <Pressable
              style={[styles.savePrefsBtn, savingPrefs && { opacity: 0.7 }]}
              onPress={handleSavePreferences}
              disabled={savingPrefs}
            >
              {savingPrefs ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : savedPrefs ? (
                <>
                  <Ionicons name="checkmark-circle" size={18} color="#fff" />
                  <Text style={styles.savePrefsText}>Saved!</Text>
                </>
              ) : (
                <Text style={styles.savePrefsText}>Save Preferences</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      {/* About */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="information-circle-outline" size={20} color={colors.mutedForeground} />
            <Text style={styles.rowLabel}>App version</Text>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.mutedForeground} />
            <Text style={styles.rowLabel}>Data privacy</Text>
            <Text style={styles.rowValue}>HIPAA aware</Text>
          </View>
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

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    pageHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    avatarSection: { alignItems: "center", paddingVertical: 20, paddingHorizontal: 20 },
    avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 12 },
    avatarText: { fontSize: 28, fontWeight: "700", color: "#fff", fontFamily: "Inter_700Bold" },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
    name: { fontSize: 20, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emailDisplay: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    nameEditRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    nameInput: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 12, color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular", backgroundColor: colors.card },
    saveBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    cancelBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" },
    section: { marginHorizontal: 16, marginBottom: 16 },
    sectionTitle: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    rowLabel: { flex: 1, fontSize: 15, color: colors.foreground, fontFamily: "Inter_400Regular" },
    rowValue: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    rowAction: { fontSize: 14, fontFamily: "Inter_500Medium" },
    divider: { height: 1, backgroundColor: colors.border, marginHorizontal: 16 },
    helperText: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    errorText: { fontSize: 13, color: colors.destructive, fontFamily: "Inter_400Regular" },
    successRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    inlineRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    inlineInput: { height: 42, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.foreground, fontSize: 14, fontFamily: "Inter_400Regular", backgroundColor: colors.background },
    inlineBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, height: 42, alignItems: "center", justifyContent: "center" },
    inlineBtnText: { color: "#fff", fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    prefLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    prefLabel: { fontSize: 15, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    langGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    langChip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
    langChipActive: { borderColor: colors.primary, backgroundColor: colors.primary + "15" },
    langFlag: { fontSize: 18 },
    langText: { fontSize: 14, fontWeight: "500", color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    themeRow: { flexDirection: "row", gap: 10 },
    themeChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
    themeChipActive: { borderColor: colors.primary, backgroundColor: colors.primary + "15" },
    themeText: { fontSize: 14, fontWeight: "500", color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    savePrefsBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, borderRadius: 12, height: 46 },
    savePrefsText: { color: "#fff", fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    signOutBtn: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginTop: 8, backgroundColor: colors.destructive + "14", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.destructive + "30" },
    signOutText: { fontSize: 16, color: colors.destructive, fontWeight: "500", fontFamily: "Inter_500Medium" },
  });
}
