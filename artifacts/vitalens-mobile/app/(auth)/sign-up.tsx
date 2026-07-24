import { useSSO, useSignUp } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import * as AuthSession from "expo-auth-session";
import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

WebBrowser.maybeCompleteAuthSession();

type Step = "form" | "verify";

export default function SignUpScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signUp, setActive, isLoaded } = useSignUp();
  const { startSSOFlow } = useSSO();
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const codeRef = useRef<TextInput>(null);

  async function handleGoogleSignUp() {
    setGoogleLoading(true);
    setError("");
    try {
      const { createdSessionId, setActive: setActiveSSO } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri(),
      });
      if (createdSessionId && setActiveSSO) {
        await setActiveSSO({ session: createdSessionId });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: unknown) {
      const e = err as { errors?: { message: string }[] };
      setError(e.errors?.[0]?.message ?? "Google sign-up failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSignUp() {
    if (!isLoaded || !email || !password) return;
    setLoading(true);
    setError("");
    try {
      await signUp.create({ emailAddress: email.trim(), password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStep("verify");
      setTimeout(() => codeRef.current?.focus(), 300);
    } catch (err: unknown) {
      const e = err as { errors?: { message: string }[] };
      setError(e.errors?.[0]?.message ?? "Sign up failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    if (!isLoaded || !code) return;
    setLoading(true);
    setError("");
    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setError("Verification incomplete. Please try again.");
      }
    } catch (err: unknown) {
      const e = err as { errors?: { message: string }[] };
      setError(e.errors?.[0]?.message ?? "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  const styles = makeStyles(colors);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <View style={styles.logo}>
            <Ionicons name="eye-outline" size={32} color={colors.primary} />
          </View>
          <Text style={styles.appName}>CareChronicle</Text>
          <Text style={styles.subtitle}>Medical AI</Text>
        </View>

        <View style={styles.form}>
          {step === "form" ? (
            <>
              <Text style={styles.title}>Create account</Text>

              {!!error && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color={colors.destructive} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Google SSO */}
              <Pressable
                style={[styles.googleButton, googleLoading && styles.buttonDisabled]}
                onPress={handleGoogleSignUp}
                disabled={googleLoading || loading}
              >
                {googleLoading ? (
                  <ActivityIndicator color={colors.foreground} />
                ) : (
                  <>
                    <GoogleIcon />
                    <Text style={styles.googleButtonText}>Continue with Google</Text>
                  </>
                )}
              </Pressable>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="mail-outline" size={18} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="At least 8 characters"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                  <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              </View>

              <Pressable
                style={[styles.button, (loading || !email || !password) && styles.buttonDisabled]}
                onPress={handleSignUp}
                disabled={loading || !email || !password}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create Account</Text>}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.title}>Check your email</Text>
              <Text style={styles.verifyDesc}>
                We sent a 6-digit code to {email}. Enter it below.
              </Text>

              {!!error && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color={colors.destructive} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Verification code</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="keypad-outline" size={18} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    ref={codeRef}
                    style={styles.input}
                    value={code}
                    onChangeText={setCode}
                    placeholder="123456"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
              </View>

              <Pressable
                style={[styles.button, (loading || code.length < 6) && styles.buttonDisabled]}
                onPress={handleVerify}
                disabled={loading || code.length < 6}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Verify Email</Text>}
              </Pressable>

              <Pressable onPress={() => { setStep("form"); setCode(""); setError(""); }}>
                <Text style={[styles.link, { textAlign: "center" }]}>← Back</Text>
              </Pressable>
            </>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/(auth)/sign-in" asChild>
              <Pressable>
                <Text style={styles.link}>Sign in</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function GoogleIcon() {
  return (
    <View style={{ width: 20, height: 20, marginRight: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: "#4285F4", lineHeight: 20 }}>G</Text>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    inner: { flex: 1, justifyContent: "center", paddingHorizontal: 28 },
    header: { alignItems: "center", marginBottom: 40 },
    logo: {
      width: 72, height: 72, borderRadius: 20,
      backgroundColor: colors.primary + "22",
      alignItems: "center", justifyContent: "center", marginBottom: 12,
    },
    appName: { fontSize: 28, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    subtitle: { fontSize: 14, color: colors.primary, fontFamily: "Inter_500Medium", marginTop: 2 },
    form: { gap: 14 },
    title: { fontSize: 22, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
    verifyDesc: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginBottom: 8 },
    errorBox: {
      flexDirection: "row", alignItems: "center", gap: 8,
      backgroundColor: colors.destructive + "18", borderRadius: 10,
      padding: 12, borderWidth: 1, borderColor: colors.destructive + "40",
    },
    errorText: { flex: 1, fontSize: 13, color: colors.destructive, fontFamily: "Inter_400Regular" },
    googleButton: {
      flexDirection: "row", alignItems: "center", justifyContent: "center",
      backgroundColor: colors.card, borderRadius: 14,
      height: 52, borderWidth: 1, borderColor: colors.border,
    },
    googleButtonText: { fontSize: 15, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    divider: { flexDirection: "row", alignItems: "center", gap: 12 },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
    dividerText: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    inputGroup: { gap: 6 },
    label: { fontSize: 13, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    inputWrap: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: colors.card, borderRadius: 12,
      borderWidth: 1, borderColor: colors.border,
    },
    inputIcon: { paddingLeft: 14 },
    input: {
      flex: 1, height: 50, paddingHorizontal: 12,
      color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular",
    },
    eyeBtn: { paddingHorizontal: 14 },
    button: {
      backgroundColor: colors.primary, borderRadius: 14,
      height: 52, alignItems: "center", justifyContent: "center", marginTop: 2,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { color: "#fff", fontSize: 16, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    footer: { flexDirection: "row", justifyContent: "center", marginTop: 4 },
    footerText: { color: colors.mutedForeground, fontSize: 14, fontFamily: "Inter_400Regular" },
    link: { color: colors.primary, fontSize: 14, fontWeight: "500", fontFamily: "Inter_500Medium" },
  });
}
