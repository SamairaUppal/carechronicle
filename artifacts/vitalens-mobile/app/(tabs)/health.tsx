import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiJson, apiFetch } from "@/lib/api";

interface SavedMedication {
  id: number;
  medicationName: string;
  notes: string | null;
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
  appointment: "#3B82F6",
  medication: "#10B981",
  lab_result: "#F59E0B",
  symptom: "#EF4444",
  procedure: "#8B5CF6",
  diagnosis: "#EC4899",
  other: "#6B7A99",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default function HealthTab() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const isWeb = Platform.OS === "web";
  const [activeTab, setActiveTab] = useState<"medications" | "timeline">("medications");
  const [showAddMed, setShowAddMed] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const topPad = isWeb ? 67 : insets.top;
  const bottomPad = isWeb ? 34 : insets.bottom;

  // Medications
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

  const styles = makeStyles(colors);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>Health</Text>
        <Pressable
          style={styles.addBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (activeTab === "medications") setShowAddMed(true);
            else setShowAddEvent(true);
          }}
        >
          <Ionicons name="add" size={24} color={colors.primary} />
        </Pressable>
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

      {/* Medications list */}
      {activeTab === "medications" && (
        medsLoading ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
        ) : (
          <FlatList
            data={meds ?? []}
            keyExtractor={(item) => String(item.id)}
            refreshControl={<RefreshControl refreshing={medsRefetching} onRefresh={refetchMeds} tintColor={colors.primary} />}
            contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="medical-outline" size={48} color={colors.mutedForeground} />
                <Text style={styles.emptyTitle}>No medications saved</Text>
                <Text style={styles.emptyText}>Tap + to add medications you take</Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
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
                <Text style={styles.cardDate}>{formatDate(item.savedAt)}</Text>
              </Pressable>
            )}
          />
        )
      )}

      {/* Timeline list */}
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

      <AddMedicationModal
        visible={showAddMed}
        onClose={() => setShowAddMed(false)}
        onSaved={() => { setShowAddMed(false); qc.invalidateQueries({ queryKey: ["saved-medications"] }); }}
        colors={colors}
      />
      <AddTimelineModal
        visible={showAddEvent}
        onClose={() => setShowAddEvent(false)}
        onSaved={() => { setShowAddEvent(false); qc.invalidateQueries({ queryKey: ["timeline"] }); }}
        colors={colors}
      />
    </View>
  );
}

function AddMedicationModal({
  visible, onClose, onSaved, colors,
}: { visible: boolean; onClose: () => void; onSaved: () => void; colors: ReturnType<typeof useColors> }) {
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const styles = makeStyles(colors);

  async function handleSave() {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await apiJson("/api/saved-medications", {
        method: "POST",
        body: JSON.stringify({ medicationName: name.trim(), notes: notes.trim() || undefined }),
      });
      setName(""); setNotes("");
      onSaved();
    } catch { Alert.alert("Error", "Could not save medication"); }
    finally { setLoading(false); }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Add Medication</Text>
          <TextInput style={styles.sheetInput} value={name} onChangeText={setName} placeholder="Medication name" placeholderTextColor={colors.mutedForeground} />
          <TextInput style={[styles.sheetInput, { height: 80, textAlignVertical: "top" }]} value={notes} onChangeText={setNotes} placeholder="Notes (optional)" placeholderTextColor={colors.mutedForeground} multiline />
          <Pressable style={[styles.sheetBtn, !name.trim() && { opacity: 0.5 }]} onPress={handleSave} disabled={!name.trim() || loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.sheetBtnText}>Save</Text>}
          </Pressable>
          <Pressable onPress={onClose}><Text style={[styles.sheetBtnText, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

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
          <TextInput style={[styles.sheetInput, { height: 70, textAlignVertical: "top" }]} value={desc} onChangeText={setDesc} placeholder="Notes (optional)" placeholderTextColor={colors.mutedForeground} multiline />
          <Pressable style={[styles.sheetBtn, !title.trim() && { opacity: 0.5 }]} onPress={handleSave} disabled={!title.trim() || loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.sheetBtnText}>Save</Text>}
          </Pressable>
          <Pressable onPress={onClose}><Text style={[styles.sheetBtnText, { color: colors.mutedForeground, textAlign: "center", marginTop: 8 }]}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
    heading: { fontSize: 26, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    addBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    segmentedWrap: { paddingHorizontal: 16, marginBottom: 12 },
    segmented: { flexDirection: "row", backgroundColor: colors.muted, borderRadius: 12, padding: 3 },
    segment: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 10 },
    segmentActive: { backgroundColor: colors.background, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
    segmentText: { fontSize: 14, fontWeight: "500", color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    segmentTextActive: { color: colors.foreground },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 16, paddingTop: 4 },
    empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
    emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 32, fontFamily: "Inter_400Regular" },
    card: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
    iconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    cardTitle: { fontSize: 14, fontWeight: "500", color: colors.foreground, fontFamily: "Inter_500Medium" },
    cardSub: { fontSize: 12, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular" },
    cardDate: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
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
