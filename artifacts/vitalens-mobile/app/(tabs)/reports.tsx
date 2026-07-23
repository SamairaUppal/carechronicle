import { Ionicons, Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { fetch as expoFetch } from "expo/fetch";
import React, { useRef, useState } from "react";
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
import { useLanguage } from "@/hooks/useLanguage";
import { apiJson, apiFetch, getAuthToken, getBaseUrl } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReportEntry {
  id: number;
  fileName: string | null;
  analysisText: string | null;
  createdAt: string;
}

interface AnalysisSection { title: string; content: string; }

type UploadStatus = "idle" | "picking" | "uploading" | "analyzing" | "done" | "error";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  return new Date(d).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function parseSections(text: string): AnalysisSection[] {
  const result: AnalysisSection[] = [];
  const lines = text.split("\n");
  let title = "";
  let content: string[] = [];
  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (title || content.some((l) => l.trim())) {
        result.push({ title: title || "Overview", content: content.join("\n").trim() });
      }
      title = line.slice(3).trim();
      content = [];
    } else {
      content.push(line);
    }
  }
  if (title || content.some((l) => l.trim())) {
    result.push({ title: title || "Overview", content: content.join("\n").trim() });
  }
  return result;
}

const SECTION_STYLES: { match: string; color: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { match: "shows",        color: "#1FADAD", icon: "document-text-outline" },
  { match: "finding",      color: "#3B82F6", icon: "list-outline" },
  { match: "means",        color: "#10B981", icon: "heart-outline" },
  { match: "next step",    color: "#F59E0B", icon: "arrow-forward-circle-outline" },
  { match: "question",     color: "#8B5CF6", icon: "help-circle-outline" },
];

function getSectionStyle(title: string) {
  const t = title.toLowerCase();
  return (
    SECTION_STYLES.find((s) => t.includes(s.match)) ?? { color: "#1FADAD", icon: "document-outline" as keyof typeof Ionicons.glyphMap }
  );
}

// ─── Report Card ──────────────────────────────────────────────────────────────

function ReportCard({ item, onDelete, colors }: { item: ReportEntry; onDelete: () => void; colors: ReturnType<typeof useColors> }) {
  const [expanded, setExpanded] = useState(false);
  const sections = item.analysisText ? parseSections(item.analysisText) : [];
  const styles = makeStyles(colors);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
      onPress={() => setExpanded(!expanded)}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconWrap}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
        </View>
        <View style={styles.cardMeta}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.fileName ?? "Medical Report"}</Text>
          <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        </View>
        <Pressable onPress={onDelete} hitSlop={8}>
          <Ionicons name="trash-outline" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Feather name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.mutedForeground} />
      </View>

      {expanded && sections.length > 0 && (
        <View style={{ marginTop: 12, gap: 8 }}>
          {sections.map((sec, i) => {
            const style = getSectionStyle(sec.title);
            return (
              <View key={i} style={[styles.sectionCard, { borderColor: style.color + "40" }]}>
                <View style={[styles.sectionHeader, { backgroundColor: style.color + "18" }]}>
                  <Ionicons name={style.icon} size={15} color={style.color} />
                  <Text style={[styles.sectionTitle, { color: style.color }]}>{sec.title}</Text>
                </View>
                <Text style={styles.sectionContent}>{sec.content}</Text>
              </View>
            );
          })}
        </View>
      )}

      {expanded && !sections.length && !!item.analysisText && (
        <ScrollView style={{ maxHeight: 200, marginTop: 12 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionContent}>{item.analysisText}</Text>
        </ScrollView>
      )}
    </Pressable>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ReportsTab() {
  const colors = useColors();
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [streamedText, setStreamedText] = useState("");
  const [uploadError, setUploadError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const { data: reports, isLoading, refetch, isRefetching } = useQuery<ReportEntry[]>({
    queryKey: ["reports"],
    queryFn: () => apiJson("/api/reports/history"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/reports/history/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reports"] }),
  });

  function handleDelete(id: number) {
    Alert.alert("Delete report", "Remove this analysis from your history?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  async function handleUpload() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    setUploadStatus("picking");
    let picked;
    try {
      picked = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*", "application/msword",
               "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        copyToCacheDirectory: true,
      });
    } catch {
      setUploadStatus("idle");
      return;
    }

    if (picked.canceled || !picked.assets?.length) {
      setUploadStatus("idle");
      return;
    }

    const file = picked.assets[0];
    setUploadStatus("uploading");
    setStatusMsg("Uploading document…");
    setStreamedText("");
    setUploadError("");

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    try {
      const token = await getAuthToken();
      const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

      // Step 1: Upload file via native fetch — React Native's global fetch handles
      // {uri, name, type} FormData objects correctly (expo/fetch does not).
      setStatusMsg("Uploading document…");
      const uploadForm = new FormData();
      uploadForm.append("file", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType ?? "application/pdf",
      } as any);

      const uploadRes = await fetch(`${getBaseUrl()}/api/upload`, {
        method: "POST",
        body: uploadForm,
        headers: authHeader as Record<string, string>,
      });

      if (!uploadRes.ok) {
        const err = await uploadRes.text().catch(() => "");
        throw new Error(err || `Upload failed (${uploadRes.status})`);
      }

      const { fileId, filename: uploadedName } = await uploadRes.json() as {
        fileId: string;
        filename: string;
      };

      // Step 2: Stream analysis via expo/fetch (which supports getReader for SSE).
      setStatusMsg("Analyzing report…");
      const res = await expoFetch(`${getBaseUrl()}/api/analyze-report-mobile`, {
        method: "POST",
        body: JSON.stringify({ fileId, filename: uploadedName ?? file.name, lang }),
        headers: {
          "Content-Type": "application/json",
          ...authHeader,
        },
      });

      if (!res.ok) {
        throw new Error(`Analysis failed (${res.status})`);
      }

      setUploadStatus("analyzing");

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(part.slice(6));
            if (parsed.type === "status") {
              setStatusMsg(parsed.text ?? "");
            } else if (parsed.type === "delta") {
              setStreamedText((prev) => prev + (parsed.text ?? ""));
            } else if (parsed.type === "done") {
              setUploadStatus("done");
              setStatusMsg("");
              qc.invalidateQueries({ queryKey: ["reports"] });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (parsed.type === "error") {
              setUploadStatus("error");
              setUploadError(parsed.error ?? "Analysis failed.");
            }
          } catch { /* ignore malformed */ }
        }
      }

      // Ensure done if stream ended without explicit done event
      setUploadStatus((prev) => {
        if (prev !== "error" && prev !== "done") {
          qc.invalidateQueries({ queryKey: ["reports"] });
          return "done";
        }
        return prev;
      });

    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setUploadStatus("error");
      setUploadError(err?.message ?? "Could not upload. Please try again.");
    }
  }

  function handleDismissResult() {
    setUploadStatus("idle");
    setStreamedText("");
    setStatusMsg("");
    setUploadError("");
  }

  const styles = makeStyles(colors);
  const sections = parseSections(streamedText);
  const isUploading = uploadStatus === "uploading" || uploadStatus === "analyzing";

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Reports</Text>
        <Pressable
          style={[styles.uploadBtn, isUploading && { opacity: 0.7 }]}
          onPress={handleUpload}
          disabled={isUploading || uploadStatus === "picking"}
        >
          {isUploading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
              <Text style={styles.uploadBtnText}>Upload</Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Streaming result panel */}
      {uploadStatus !== "idle" && (
        <View style={styles.resultPanel}>
          {/* Status chip */}
          {(isUploading || uploadStatus === "picking") && (
            <View style={styles.statusChip}>
              <ActivityIndicator color={colors.primary} size="small" />
              <Text style={styles.statusText}>{statusMsg || "Processing…"}</Text>
            </View>
          )}

          {uploadStatus === "error" && (
            <View style={styles.errorChip}>
              <Ionicons name="alert-circle-outline" size={18} color={colors.destructive} />
              <Text style={[styles.statusText, { color: colors.destructive, flex: 1 }]}>{uploadError}</Text>
              <Pressable onPress={handleDismissResult}>
                <Ionicons name="close" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
          )}

          {/* Streaming section cards */}
          {sections.length > 0 && (
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
              <View style={{ gap: 8, paddingBottom: 4 }}>
                {sections.map((sec, i) => {
                  const style = getSectionStyle(sec.title);
                  const isLast = uploadStatus === "analyzing" && i === sections.length - 1;
                  return (
                    <View key={i} style={[styles.sectionCard, { borderColor: style.color + "40" }]}>
                      <View style={[styles.sectionHeader, { backgroundColor: style.color + "18" }]}>
                        <Ionicons name={style.icon} size={15} color={style.color} />
                        <Text style={[styles.sectionTitle, { color: style.color }]}>{sec.title}</Text>
                      </View>
                      <Text style={styles.sectionContent}>
                        {sec.content}
                        {isLast ? <Text style={{ color: colors.primary }}>▋</Text> : null}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {/* Raw text while sections haven't appeared yet */}
          {sections.length === 0 && streamedText.length > 0 && (
            <Text style={styles.sectionContent}>{streamedText}<Text style={{ color: colors.primary }}>▋</Text></Text>
          )}

          {uploadStatus === "done" && (
            <Pressable style={styles.dismissBtn} onPress={handleDismissResult}>
              <Text style={styles.dismissText}>Clear — saved to history ✓</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Supported formats hint */}
      {uploadStatus === "idle" && (
        <View style={styles.hintBanner}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.hintText}>
            Supports PDF, images, and Word documents up to 25 MB. Tap <Text style={{ fontWeight: "600" }}>Upload</Text> to pick a file.
          </Text>
        </View>
      )}

      {/* History */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionLabel}>Analysis history</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
      ) : (
        <FlatList
          data={reports ?? []}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={48} color={colors.mutedForeground} />
              <Text style={styles.emptyTitle}>No reports yet</Text>
              <Text style={styles.emptyText}>Upload a lab result, prescription, or imaging report to get an AI analysis</Text>
            </View>
          }
          renderItem={({ item }) => (
            <ReportCard item={item} onDelete={() => handleDelete(item.id)} colors={colors} />
          )}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    uploadBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
    uploadBtnText: { color: "#fff", fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    hintBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.primary + "10", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.primary + "25" },
    hintText: { flex: 1, fontSize: 13, color: colors.foreground, fontFamily: "Inter_400Regular", lineHeight: 18 },
    resultPanel: { marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 },
    statusChip: { flexDirection: "row", alignItems: "center", gap: 8 },
    statusText: { fontSize: 14, color: colors.foreground, fontFamily: "Inter_400Regular" },
    errorChip: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.destructive + "12", borderRadius: 10, padding: 10 },
    sectionCard: { backgroundColor: colors.background, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9 },
    sectionTitle: { fontSize: 13, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    sectionContent: { fontSize: 13, color: colors.foreground, lineHeight: 20, fontFamily: "Inter_400Regular", padding: 12, paddingTop: 4 },
    dismissBtn: { alignItems: "center", paddingTop: 4 },
    dismissText: { fontSize: 13, color: colors.primary, fontFamily: "Inter_500Medium" },
    sectionHeaderRow: { paddingHorizontal: 20, marginBottom: 8 },
    sectionLabel: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 16 },
    empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 32, fontFamily: "Inter_400Regular" },
    card: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 8, padding: 14, overflow: "hidden" },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    iconWrap: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.primary + "18", alignItems: "center", justifyContent: "center" },
    cardMeta: { flex: 1 },
    cardTitle: { fontSize: 14, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    cardDate: { fontSize: 12, color: colors.mutedForeground, marginTop: 1, fontFamily: "Inter_400Regular" },
  });
}
