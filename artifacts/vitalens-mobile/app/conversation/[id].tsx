import { useLocalSearchParams, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch } from "expo/fetch";
import { useLanguage } from "@/hooks/useLanguage";
import React, { useRef, useState, useEffect } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson, getAuthToken, getBaseUrl } from "@/lib/api";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

interface ConversationInfo {
  id: number;
  title: string;
}

let msgCounter = 0;
function genId(): string {
  msgCounter++;
  return `msg-${Date.now()}-${msgCounter}-${Math.random().toString(36).slice(2, 9)}`;
}

function TypingIndicator({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10 }}>
      <View style={{
        backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4,
        paddingHorizontal: 14, paddingVertical: 10, gap: 4, flexDirection: "row", alignItems: "center",
        borderWidth: 1, borderColor: colors.border,
      }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mutedForeground, opacity: 0.5 + i * 0.2 }} />
        ))}
      </View>
    </View>
  );
}

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const { data: convo } = useQuery<ConversationInfo>({
    queryKey: ["conversation", id],
    queryFn: () => apiJson(`/api/conversations/${id}`),
    enabled: !!id,
  });

  const { data: serverMessages, isLoading } = useQuery<Message[]>({
    queryKey: ["conversation-messages", id],
    queryFn: () => apiJson(`/api/conversations/${id}/messages`),
    enabled: !!id,
  });

  useEffect(() => {
    if (serverMessages && !initialized) {
      setMessages(serverMessages.map((m) => ({ ...m, id: m.id ?? genId() })));
      setInitialized(true);
    }
  }, [serverMessages, initialized]);

  async function handleSend() {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: Message = { id: genId(), role: "user", content: text, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setIsStreaming(true);
    setShowTyping(true);

    try {
      const token = await getAuthToken();
      const base = getBaseUrl();
      const response = await fetch(`${base}/api/conversations/${id}/messages?lang=${lang}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ content: text }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";
      let assistantId = genId();
      let assistantAdded = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            const chunk =
              parsed.content ??
              parsed.text ??
              parsed.delta?.content ??
              parsed.choices?.[0]?.delta?.content ??
              "";
            if (chunk) {
              fullContent += chunk;
              if (!assistantAdded) {
                setShowTyping(false);
                setMessages((prev) => [
                  ...prev,
                  { id: assistantId, role: "assistant", content: fullContent, createdAt: new Date().toISOString() },
                ]);
                assistantAdded = true;
              } else {
                setMessages((prev) => {
                  const updated = [...prev];
                  const idx = updated.findIndex((m) => m.id === assistantId);
                  if (idx !== -1) updated[idx] = { ...updated[idx], content: fullContent };
                  return updated;
                });
              }
            }
          } catch {}
        }
      }
    } catch {
      setShowTyping(false);
      setMessages((prev) => [
        ...prev,
        { id: genId(), role: "assistant", content: "Sorry, something went wrong. Please try again.", createdAt: new Date().toISOString() },
      ]);
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
      inputRef.current?.focus();
    }
  }

  const styles = makeStyles(colors);
  const reversed = [...messages].reverse();
  const headerOffset = isWeb ? 67 : 0;
  const bottomPad = isWeb ? 34 : insets.bottom;

  return (
    <>
      <Stack.Screen options={{ title: convo?.title ?? "Chat", headerTintColor: colors.primary }} />
      <KeyboardAvoidingView style={styles.container} behavior="padding" keyboardVerticalOffset={headerOffset}>
        {isLoading && messages.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
        ) : (
          <FlatList
            data={reversed}
            keyExtractor={(item) => item.id}
            inverted={!!messages.length}
            renderItem={({ item }) => (
              <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.aiBubble]}>
                {item.role === "assistant" && (
                  <View style={styles.aiAvatar}>
                    <Ionicons name="eye-outline" size={14} color={colors.primary} />
                  </View>
                )}
                <View style={[styles.bubbleContent, item.role === "user" ? styles.userContent : styles.aiContent]}>
                  <Text style={[styles.bubbleText, item.role === "user" ? styles.userText : styles.aiText]}>
                    {item.content}
                  </Text>
                </View>
              </View>
            )}
            ListHeaderComponent={showTyping ? <TypingIndicator colors={colors} /> : null}
            ListEmptyComponent={
              !isLoading ? (
                <View style={styles.emptyWrap}>
                  <View style={styles.emptyIcon}><Ionicons name="eye-outline" size={32} color={colors.primary} /></View>
                  <Text style={styles.emptyTitle}>CareChronicle Medical AI</Text>
                  <Text style={styles.emptyText}>Ask me anything about your health, medications, or lab results.</Text>
                </View>
              ) : null
            }
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8 }}
          />
        )}

        <View style={[styles.inputBar, { paddingBottom: bottomPad + 8 }]}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={input}
            onChangeText={setInput}
            placeholder="Ask a medical question…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            blurOnSubmit={false}
            onSubmitEditing={handleSend}
          />
          <Pressable
            style={[styles.sendBtn, (!input.trim() || isStreaming) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!input.trim() || isStreaming}
          >
            {isStreaming ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="arrow-up" size={20} color="#fff" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    bubble: { flexDirection: "row", marginBottom: 6, alignItems: "flex-end" },
    userBubble: { justifyContent: "flex-end" },
    aiBubble: { justifyContent: "flex-start", gap: 8 },
    aiAvatar: {
      width: 28, height: 28, borderRadius: 8,
      backgroundColor: colors.primary + "18",
      alignItems: "center", justifyContent: "center", marginBottom: 2,
    },
    bubbleContent: { maxWidth: "78%", borderRadius: 18, padding: 12 },
    userContent: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
    aiContent: { backgroundColor: colors.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
    bubbleText: { fontSize: 15, lineHeight: 22, fontFamily: "Inter_400Regular" },
    userText: { color: "#fff" },
    aiText: { color: colors.foreground },
    emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 10 },
    emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primary + "18", alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 40, fontFamily: "Inter_400Regular", lineHeight: 20 },
    inputBar: {
      flexDirection: "row", alignItems: "flex-end", gap: 10,
      paddingHorizontal: 14, paddingTop: 10,
      backgroundColor: colors.background,
      borderTopWidth: 1, borderTopColor: colors.border,
    },
    textInput: {
      flex: 1, minHeight: 44, maxHeight: 120,
      backgroundColor: colors.card, borderRadius: 22,
      paddingHorizontal: 16, paddingVertical: 10,
      borderWidth: 1, borderColor: colors.border,
      color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular",
    },
    sendBtn: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },
    sendBtnDisabled: { opacity: 0.4 },
  });
}
