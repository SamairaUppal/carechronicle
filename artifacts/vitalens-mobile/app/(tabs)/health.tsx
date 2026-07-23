import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch as expoFetch } from "expo/fetch";
import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/hooks/useLanguage";
import { apiJson, apiFetch, getAuthToken, getBaseUrl } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SavedMedication {
  id: number;
  medicationName: string;
  notes: string | null;
  aiExplanation: string | null;
  savedAt: string;
}

interface TimelineEntry {
  id: number;
  title: string;
  description: string | null;
  category: string;
  eventDate: string;
  createdAt: string;
}

interface MedSection { title: string; content: string; }

// ─── Constants ────────────────────────────────────────────────────────────────

const TIMELINE_CATEGORIES = [
  { value: "appointment", label: "Appointment", icon: "calendar-outline" as const },
  { value: "medication", label: "Medication", icon: "medical-outline" as const },
  { value: "lab_result", label: "Lab Result", icon: "flask-outline" as const },
  { value: "symptom", label: "Symptom", icon: "pulse-outline" as const },
  { value: "procedure", label: "Procedure", icon: "cut-outline" as const },
  { value: "diagnosis", label: "Diagnosis", icon: "clipboard-outline" as const },
  { value: "other", label: "Other", icon: "ellipsis-horizontal-outline" as const },
];

const CATEGORY_COLORS: Record<string, string> = {
  appointment: "#3B82F6", medication: "#10B981", lab_result: "#F59E0B",
  symptom: "#EF4444", procedure: "#8B5CF6", diagnosis: "#EC4899", other: "#6B7A99",
};

function getSectionStyle(title: string): { color: string; bg: string; icon: keyof typeof Ionicons.glyphMap } {
  const t = title.toLowerCase();
  if (t.includes("what it is")) return { color: "#1FADAD", bg: "#1FADAD18", icon: "information-circle-outline" };
  if (t.includes("used for")) return { color: "#3B82F6", bg: "#3B82F618", icon: "medkit-outline" };
  if (t.includes("dosage")) return { color: "#10B981", bg: "#10B98118", icon: "fitness-outline" };
  if (t.includes("side effect")) return { color: "#F59E0B", bg: "#F59E0B18", icon: "warning-outline" };
  if (t.includes("warning")) return { color: "#EF4444", bg: "#EF444418", icon: "alert-circle-outline" };
  if (t.includes("interaction")) return { color: "#8B5CF6", bg: "#8B5CF618", icon: "flash-outline" };
  if (t.includes("prescription")) return { color: "#94A3B8", bg: "#94A3B818", icon: "document-text-outline" };
  if (t.includes("tip")) return { color: "#059669", bg: "#05966918", icon: "bulb-outline" };
  return { color: "#1FADAD", bg: "#1FADAD18", icon: "information-circle-outline" };
}

function parseStreamedText(text: string): MedSection[] {
  const result: MedSection[] = [];
  const lines = text.split("\n");
  let currentTitle = "";
  let currentContent: string[] = [];

  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (currentTitle || currentContent.some((l) => l.trim() !== "")) {
        result.push({ title: currentTitle || "Overview", content: currentContent.join("\n").trim() });
      }
      currentTitle = line.substring(3).trim();
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }
  if (currentTitle || currentContent.some((l) => l.trim() !== "")) {
    result.push({ title: currentTitle || "Overview", content: currentContent.join("\n").trim() });
  }
  return result;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function HealthTab() {
  const colors = useColors();
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  const [activeTab, setActiveTab] = useState<"medications" | "timeline">("medications");
  const [showAddEvent, setShowAddEvent] = useState(false);

  // Med search state
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [searchStatus, setSearchStatus] = useState<"idle" | "searching" | "done" | "error">("idle");
  const [streamedText, setStreamedText] = useState("");
  const [searchError, setSearchError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  // Saved medications
  const { data: meds, isLoading: medsLoading, refetch: refetchMeds, isRefetching: medsRefetching } =
    useQuery<SavedMedication[]>({
      queryKey: ["saved-medications"],
      queryFn: () => apiJson("/api/saved-medications"),
    });

  const deleteMedMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/saved-medications/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-medications"] }),
  });

  // Timeline
  const { data: timeline, isLoading: tlLoading, refetch: refetchTl, isRefetching: tlRefetching } =
    useQuery<TimelineEntry[]>({
      queryKey: ["timeline"],
      queryFn: () => apiJson("/api/health-timeline"),
    });

  const deleteTlMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/health-timeline/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["timeline"] }),
  });

  const sections = useMemo(() => parseStreamedText(streamedText), [streamedText]);

  async function handleSearch() {
    const q = searchInput.trim();
    if (!q) return;
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setActiveSearch(q);
    setSearchStatus("searching");
    setStreamedText("");
    setSearchError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const token = await getAuthToken();
      const url = `${getBaseUrl()}/api/medicines/lookup?lang=${lang}`;
      const res = await expoFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name: q }),
        // @ts-ignore - expo/fetch supports signal
        signal: abortRef.current.signal,
      });

      if (!res.ok) throw new Error("Lookup failed");

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          if (part.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(part.slice(6));
              if (parsed.type === "delta") {
                accumulated += parsed.text ?? "";
                setStreamedText((p) => p + (parsed.text ?? ""));
              } else if (parsed.type === "done") {
                setSearchStatus("done");
                saveMedToDb(q, accumulated);
                qc.invalidateQueries({ queryKey: ["saved-medications"] });
              } else if (parsed.type === "error") {
                setSearchStatus("error");
                setSearchError(parsed.error ?? "Lookup failed.");
              }
            } catch { /* ignore malformed SSE */ }
          }
        }
      }

      setSearchStatus((prev) => {
        if (prev !== "error" && prev !== "done") {
          saveMedToDb(q, accumulated);
          qc.invalidateQueries({ queryKey: ["saved-medications"] });
          return "done";
        }
        return prev;
      });
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setSearchStatus("error");
      setSearchError("Could not look up that medication. Please try again.");
    }
  }

  async function saveMedToDb(name: string, aiExplanation: string) {
    try {
      await apiFetch("/api/saved-medications", {
        method: "POST",
        body: JSON.stringify({ medicationName: name, aiExplanation, source: "lookup" }),
      });
    } catch { /* non-critical */ }
  }

  function clearSearch() {
    if (abortRef.current) abortRef.current.abort();
    setSearchInput("");
    setActiveSearch("");
    setSearchStatus("idle");
    setStreamedText("");
    setSearchError("");
  }

  const styles = makeStyles(colors);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>Health</Text>
        {activeTab === "timeline" && (
          <Pressable style={styles.addBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowAddEvent(true); }}>
            <Ionicons name="add" size={24} color={colors.primary} />
          </Pressable>
        )}
      </View>

      {/* Segmented control */}
      <View style={styles.segmentedWrap}>
        <View style={styles.segmented}>
          {(["medications", "timeline"] as const).map((tab) => (
            <Pressable
              key={tab}
              style={[styles.segment, activeTab === tab && styles.segmentActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.segmentText, activeTab === tab && styles.segmentTextActive]}>
                {tab === "medications" ? "Medications" : "Timeline"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* ── Medications Tab ── */}
      {activeTab === "medications" && (
        <View style={{ flex: 1 }}>
          {/* Search bar */}
          <View style={styles.searchRow}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={colors.mutedForeground} />
              <TextInput
                style={styles.searchInput}
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search a medication..."
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
                autoCapitalize="none"
              />
              {searchInput.length > 0 && (
                <Pressable onPress={clearSearch}>
                  <Ionicons name="close-circle" size={18} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
            <Pressable
              style={[styles.searchBtn, !searchInput.trim() && { opacity: 0.5 }]}
              onPress={handleSearch}
              disabled={!searchInput.trim() || searchStatus === "searching"}
            >
              {searchStatus === "searching"
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.searchBtnText}>Look up</Text>}
            </Pressable>
          </View>

          {/* Results or Saved list */}
          {searchStatus !== "idle" ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomPad + 80, gap: 12 }}>
              {/* Active search header */}
              <View style={styles.searchResultHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.searchResultName}>{activeSearch}</Text>
                  {searchStatus === "searching" && (
                    <Text style={styles.searchResultSub}>Looking up medication info…</Text>
                  )}
                </View>
                <Pressable onPress={clearSearch} style={styles.clearBtn}>
                  <Ionicons name="arrow-back-outline" size={16} color={colors.mutedForeground} />
                  <Text style={styles.clearBtnText}>Back</Text>
                </Pressable>
              </View>

              {searchStatus === "error" && (
                <View style={styles.errorCard}>
                  <Ionicons name="alert-circle-outline" size={20} color={colors.destructive} />
                  <Text style={styles.errorText}>{searchError}</Text>
                </View>
              )}

              {sections.map((section, i) => {
                const style = getSectionStyle(section.title);
                const isLast = searchStatus === "searching" && i === sections.length - 1;
                return (
                  <View key={i} style={[styles.sectionCard, { borderColor: style.color + "40" }]}>
                    <View style={[styles.sectionCardHeader, { backgroundColor: style.bg }]}>
                      <Ionicons name={style.icon} size={18} color={style.color} />
                      <Text style={[styles.sectionCardTitle, { color: style.color }]}>{section.title}</Text>
                    </View>
                    <View style={styles.sectionCardBody}>
                      <Text style={styles.sectionCardContent}>{section.content}</Text>
                      {isLast && <Text style={styles.cursor}>▋</Text>}
                    </View>
                  </View>
                );
              })}

              {searchStatus === "searching" && sections.length === 0 && (
                <View style={styles.center}>
                  <ActivityIndicator color={colors.primary} size="large" />
                </View>
              )}
            </ScrollView>
          ) : (
            // Saved medications list
            medsLoading ? (
              <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
            ) : (
              <FlatList
                data={meds ?? []}
                keyExtractor={(item) => String(item.id)}
                refreshControl={<RefreshControl refreshing={medsRefetching} onRefresh={refetchMeds} tintColor={colors.primary} />}
                contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
                ListHeaderComponent={
                  meds && meds.length > 0 ? (
                    <Text style={styles.listHeader}>Saved Medications</Text>
                  ) : null
                }
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <Ionicons name="medical-outline" size={48} color={colors.mutedForeground} />
                    <Text style={styles.emptyTitle}>No medications saved</Text>
                    <Text style={styles.emptyText}>Search a medication above to look up detailed information</Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
                    onPress={() => {
                      if (item.medicationName) {
                        setSearchInput(item.medicationName);
                        handleSearchFor(item.medicationName);
                      }
                    }}
                    onLongPress={() =>
                      Alert.alert("Remove medication", `Remove ${item.medicationName}?`, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Remove", style: "destructive", onPress: () => deleteMedMutation.mutate(item.id) },
                      ])
                    }
                  >
                    <View style={[styles.iconWrap, { backgroundColor: "#10B98120" }]}>
                      <Ionicons name="medical" size={18} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{item.medicationName}</Text>
                      {!!item.notes && <Text style={styles.cardSub} numberOfLines={1}>{item.notes}</Text>}
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 2 }}>
                      <Text style={styles.cardDate}>{formatDate(item.savedAt)}</Text>
                      <Text style={[styles.cardSub, { color: colors.primary, fontSize: 11 }]}>Tap to look up</Text>
                    </View>
                  </Pressable>
                )}
              />
            )
          )}
        </View>
      )}

      {/* ── Timeline Tab ── */}
      {activeTab === "timeline" && (
        tlLoading ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
        ) : (
          <FlatList
            data={[...(timeline ?? [])].sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime())}
            keyExtractor={(item) => String(item.id)}
            refreshControl={<RefreshControl refreshing={tlRefetching} onRefresh={refetchTl} tintColor={colors.primary} />}
            contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="time-outline" size={48} color={colors.mutedForeground} />
                <Text style={styles.emptyTitle}>No timeline entries</Text>
                <Text style={styles.emptyText}>Tap + to log appointments, symptoms, and health events</Text>
              </View>
            }
            renderItem={({ item }) => {
              const cat = TIMELINE_CATEGORIES.find((c) => c.value === item.category);
              const catColor = CATEGORY_COLORS[item.category] ?? colors.primary;
              return (
                <Pressable
                  style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
                  onLongPress={() =>
                    Alert.alert("Delete event", `Delete "${item.title}"?`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => deleteTlMutation.mutate(item.id) },
                    ])
                  }
                >
                  <View style={[styles.iconWrap, { backgroundColor: catColor + "20" }]}>
                    <Ionicons name={cat?.icon ?? "ellipsis-horizontal-outline"} size={18} color={catColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    {!!item.description && <Text style={styles.cardSub} numberOfLines={1}>{item.description}</Text>}
                  </View>
                  <Text style={styles.cardDate}>{formatDate(item.eventDate)}</Text>
                </Pressable>
              );
            }}
          />
        )
      )}

      <AddTimelineModal
        visible={showAddEvent}
        onClose={() => setShowAddEvent(false)}
        onSaved={() => { setShowAddEvent(false); qc.invalidateQueries({ queryKey: ["timeline"] }); }}
        colors={colors}
      />
    </View>
  );

  // Helper to search for a specific term without needing to set input first
  function handleSearchFor(term: string) {
    setSearchInput(term);
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setActiveSearch(term);
    setSearchStatus("searching");
    setStreamedText("");
    setSearchError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    (async () => {
      try {
        const token = await getAuthToken();
        const url = `${getBaseUrl()}/api/medicines/lookup?lang=${lang}`;
        const res = await expoFetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ name: term }),
        });
        if (!res.ok) throw new Error("Lookup failed");

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            if (part.startsWith("data: ")) {
              try {
                const parsed = JSON.parse(part.slice(6));
                if (parsed.type === "delta") {
                  accumulated += parsed.text ?? "";
                  setStreamedText((p) => p + (parsed.text ?? ""));
                } else if (parsed.type === "done") {
                  setSearchStatus("done");
                } else if (parsed.type === "error") {
                  setSearchStatus("error");
                  setSearchError(parsed.error ?? "Lookup failed.");
                }
              } catch { /* ignore */ }
            }
          }
        }
        setSearchStatus((prev) => (prev !== "error" && prev !== "done" ? "done" : prev));
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setSearchStatus("error");
        setSearchError("Could not look up that medication. Please try again.");
      }
    })();
  }
}

// ─── Add Timeline Modal ───────────────────────────────────────────────────────

function AddTimelineModal({
  visible, onClose, onSaved, colors,
}: { visible: boolean; onClose: () => void; onSaved: () => void; colors: ReturnType<typeof useColors> }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [category, setCategory] = useState("appointment");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const styles = makeStyles(colors);

  async function handleSave() {
    if (!title.trim()) return;
    setLoading(true);
    try {
      await apiJson("/api/health-timeline", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), description: desc.trim() || undefined, category, eventDate: date }),
      });
      setTitle(""); setDesc(""); setCategory("appointment"); setDate(new Date().toISOString().slice(0, 10));
      onSaved();
    } catch { Alert.alert("Error", "Could not save event"); }
    finally { setLoading(false); }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { maxHeight: "85%" }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Add Health Event</Text>
          <TextInput style={styles.sheetInput} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={colors.mutedForeground} />
          <TextInput style={styles.sheetInput} value={date} onChangeText={setDate} placeholder="Date (YYYY-MM-DD)" placeholderTextColor={colors.mutedForeground} />
          <ScrollView style={{ maxHeight: 120 }} showsVerticalScrollIndicator={false}>
            <View style={styles.catGrid}>
              {TIMELINE_CATEGORIES.map((c) => (
                <Pressable
                  key={c.value}
                  style={[styles.catChip, category === c.value && styles.catChipActive]}
                  onPress={() => setCategory(c.value)}
                >
                  <Text style={[styles.catChipText, category === c.value && { color: colors.primary }]}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <TextInput style={[styles.sheetInput, { height: 70, textAlignVertical: "top" }]} value={desc} onChangeText={setDesc} placeholder="Notes (optional)" placeholderTextColor={colors.mutedForeground} multiline />
          <Pressable style={[styles.sheetBtn, !title.trim() && { opacity: 0.5 }]} onPress={handleSave} disabled={!title.trim() || loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.sheetBtnText}>Save</Text>}
          </Pressable>
          <Pressable onPress={onClose}>
            <Text style={[styles.sheetBtnText, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    addBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    segmentedWrap: { paddingHorizontal: 16, marginBottom: 12 },
    segmented: { flexDirection: "row", backgroundColor: colors.muted, borderRadius: 12, padding: 3 },
    segment: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 10 },
    segmentActive: { backgroundColor: colors.background, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
    segmentText: { fontSize: 14, fontWeight: "500", color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    segmentTextActive: { color: colors.foreground },
    // Search
    searchRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, marginBottom: 12 },
    searchWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, height: 44 },
    searchInput: { flex: 1, color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular" },
    searchBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 14, height: 44, alignItems: "center", justifyContent: "center", minWidth: 72 },
    searchBtnText: { color: "#fff", fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    // Search results
    searchResultHeader: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 8 },
    searchResultName: { fontSize: 20, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold", textTransform: "capitalize" },
    searchResultSub: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    clearBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingLeft: 8 },
    clearBtnText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    sectionCard: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
    sectionCardHeader: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12 },
    sectionCardTitle: { fontSize: 15, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
    sectionCardBody: { padding: 12, paddingTop: 0 },
    sectionCardContent: { fontSize: 14, color: colors.foreground, lineHeight: 22, fontFamily: "Inter_400Regular" },
    cursor: { color: colors.primary, fontSize: 14 },
    errorCard: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.destructive + "15", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.destructive + "30" },
    errorText: { flex: 1, fontSize: 14, color: colors.destructive, fontFamily: "Inter_400Regular" },
    // List
    center: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 200 },
    listHeader: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
    list: { paddingHorizontal: 16, paddingTop: 4 },
    empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 32, fontFamily: "Inter_400Regular" },
    card: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
    iconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    cardTitle: { fontSize: 14, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    cardSub: { fontSize: 12, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular" },
    cardDate: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    // Modal
    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
    sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 4 },
    sheetTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    sheetInput: { backgroundColor: colors.background, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12, color: colors.foreground, fontSize: 15, fontFamily: "Inter_400Regular" },
    catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    catChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: colors.muted },
    catChipActive: { backgroundColor: colors.primary + "20", borderWidth: 1, borderColor: colors.primary },
    catChipText: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    sheetBtn: { backgroundColor: colors.primary, borderRadius: 14, height: 50, alignItems: "center", justifyContent: "center", marginTop: 4 },
    sheetBtnText: { color: "#fff", fontSize: 16, fontWeight: "600", fontFamily: "Inter_600SemiBold" },
  });
}
