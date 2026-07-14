import React, { useState, useRef, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { 
  useListTimelineEntries, 
  useCreateTimelineEntry, 
  useDeleteTimelineEntry,
  TimelineEntryCategory,
  TimelineEntryInputCategory,
  TimelineEntry
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Calendar, Pill, Activity, Stethoscope, AlertTriangle, FileText, X, ChevronRight, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListTimelineEntriesQueryKey } from "@workspace/api-client-react";
import { useI18n, LANG_INSTRUCTIONS } from "@/lib/i18n";

const CATEGORY_COLORS: Record<string, string> = {
  appointment: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  medication: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  lab_result: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
  symptom: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20",
  procedure: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  diagnosis: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  other: "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20",
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  appointment: <Calendar className="w-4 h-4" />,
  medication: <Pill className="w-4 h-4" />,
  lab_result: <FileText className="w-4 h-4" />,
  symptom: <AlertTriangle className="w-4 h-4" />,
  procedure: <Activity className="w-4 h-4" />,
  diagnosis: <Stethoscope className="w-4 h-4" />,
  other: <ChevronRight className="w-4 h-4" />,
};

function SummaryModal({ onClose, lang }: { onClose: () => void; lang: string }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const ctrl = new AbortController();

    (async () => {
      try {
        const res = await fetch(`${base}/api/health-timeline/summarize?lang=${lang}`, {
          method: "POST",
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) { setError(t.timeline.summary.errorFailed); return; }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        while (true) {
          const { done: d, value } = await reader.read();
          if (d) break;
          buf += decoder.decode(value, { stream: true });
          const parts = buf.split("\n\n");
          buf = parts.pop() ?? "";
          for (const part of parts) {
            if (!part.startsWith("data: ")) continue;
            const msg = JSON.parse(part.slice(6));
            if (msg.type === "delta") setText(txt => txt + msg.text);
            if (msg.type === "done") setDone(true);
            if (msg.type === "error") setError(msg.error);
          }
        }
      } catch (e: any) {
        if (e.name !== "AbortError") setError(t.timeline.summary.errorGeneral);
      }
    })();

    return () => ctrl.abort();
  }, [lang, t.timeline.summary]);

  // Auto-scroll as text streams in
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [text]);

  // Render markdown sections into styled blocks
  function renderSummary(raw: string) {
    const sections = raw.split(/^## /m).filter(Boolean);
    if (sections.length === 0) return <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">{raw}</p>;
    return (
      <div className="space-y-5">
        {sections.map((section, i) => {
          const newline = section.indexOf("\n");
          const heading = newline === -1 ? section : section.slice(0, newline);
          const body = newline === -1 ? "" : section.slice(newline + 1).trim();
          
          let color = "text-primary";
          const lowerHeading = heading.toLowerCase();
          if (lowerHeading.includes("overview") || lowerHeading.includes("अवलोकन") || lowerHeading.includes("resumen") || lowerHeading.includes("概览")) color = "text-teal-400";
          else if (lowerHeading.includes("milestone") || lowerHeading.includes("पड़ाव") || lowerHeading.includes("hito") || lowerHeading.includes("里程碑")) color = "text-blue-400";
          else if (lowerHeading.includes("pattern") || lowerHeading.includes("trend") || lowerHeading.includes("पैटर्न") || lowerHeading.includes("patrón") || lowerHeading.includes("趋势")) color = "text-purple-400";
          else if (lowerHeading.includes("discuss") || lowerHeading.includes("doctor") || lowerHeading.includes("चर्चा") || lowerHeading.includes("discutir") || lowerHeading.includes("讨论")) color = "text-amber-400";
          else if (lowerHeading.includes("encouragement") || lowerHeading.includes("प्रोत्साहन") || lowerHeading.includes("ánimo") || lowerHeading.includes("鼓励")) color = "text-emerald-400";

          return (
            <div key={i} className="space-y-2">
              <h3 className={`text-sm font-bold uppercase tracking-wider ${color}`}>{heading.trim()}</h3>
              <div className="text-sm text-muted-foreground leading-relaxed space-y-1.5">
                {body.split("\n").map((line, j) => {
                  const bullet = line.match(/^[-*]\s+(.+)/);
                  const numbered = line.match(/^\d+\.\s+(.+)/);
                  if (bullet) return (
                    <div key={j} className="flex gap-2 items-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/60 shrink-0 mt-1.5" />
                      <span>{bullet[1]}</span>
                    </div>
                  );
                  if (numbered) return (
                    <div key={j} className="flex gap-2 items-start">
                      <span className={`text-xs font-bold shrink-0 mt-0.5 ${color}`}>{numbered[0].split(".")[0]}.</span>
                      <span>{numbered[1]}</span>
                    </div>
                  );
                  if (line.trim()) return <p key={j}>{line}</p>;
                  return null;
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-card border border-border/60 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-lg">{t.timeline.summary.title}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:bg-secondary transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5">
          {error ? (
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          ) : text ? (
            <div>
              {renderSummary(text)}
              {!done && <span className="inline-block w-2 h-4 bg-primary/70 rounded-sm ml-1 animate-pulse" />}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <span className="text-sm">{t.timeline.summary.analyzing}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        {done && (
          <div className="px-6 py-4 border-t border-border/50 shrink-0">
            <p className="text-xs text-muted-foreground">
              {t.timeline.summary.disclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TimelinePage() {
  const { t, lang } = useI18n();
  const { data: entries, isLoading } = useListTimelineEntries();
  const createEntry = useCreateTimelineEntry();
  const deleteEntry = useDeleteTimelineEntry();
  const queryClient = useQueryClient();

  const [isAdding, setIsAdding] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [category, setCategory] = useState<TimelineEntryInputCategory>("appointment");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createEntry.mutate(
      { data: { title, description, eventDate: date, category } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTimelineEntriesQueryKey() });
          setIsAdding(false);
          setTitle("");
          setDescription("");
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteEntry.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTimelineEntriesQueryKey() });
        }
      }
    );
  };

  const sortedEntries = entries ? [...entries].sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime()) : [];

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-20">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-8 md:py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">{t.timeline.title}</h1>
            <p className="text-muted-foreground text-lg">{t.timeline.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {sortedEntries.length > 0 && (
              <Button variant="outline" onClick={() => setShowSummary(true)} className="rounded-full shadow-sm gap-2">
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">{t.timeline.summarizeProgress}</span>
              </Button>
            )}
            <Button onClick={() => setIsAdding(!isAdding)} className="rounded-full shadow-sm gap-2">
              {isAdding ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span className="hidden sm:inline">{isAdding ? t.timeline.cancel : t.timeline.addEntry}</span>
            </Button>
          </div>
        </div>

        {showSummary && <SummaryModal onClose={() => setShowSummary(false)} lang={lang} />}

        {isAdding && (
          <Card className="mb-8 p-6 animate-in slide-in-from-top-4 fade-in duration-300 shadow-md border-primary/20">
            <h3 className="text-lg font-semibold mb-4 text-foreground">{t.timeline.newEntry}</h3>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{t.timeline.formTitle}</label>
                  <Input 
                    value={title} 
                    onChange={e => setTitle(e.target.value)} 
                    placeholder={t.timeline.titlePlaceholder}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">{t.timeline.formDate}</label>
                  <Input 
                    type="date"
                    value={date} 
                    onChange={e => setDate(e.target.value)} 
                    required
                  />
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t.timeline.formCategory}</label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(TimelineEntryCategory).map((cat) => {
                    const catLabel = t.timeline.categories[cat as keyof typeof t.timeline.categories] || cat.replace("_", " ");
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat as TimelineEntryInputCategory)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border transition-all ${
                          category === cat 
                            ? "bg-primary text-primary-foreground border-primary" 
                            : "bg-secondary text-muted-foreground border-transparent hover:bg-secondary/80"
                        }`}
                      >
                        {catLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t.timeline.formNotes}</label>
                <textarea 
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[80px]"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={t.timeline.notesPlaceholder}
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createEntry.isPending}>
                  {createEntry.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t.timeline.saveEntry}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="text-center py-24 bg-card rounded-xl border border-dashed border-border/60">
            <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mx-auto mb-4 text-muted-foreground">
              <Calendar className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-semibold mb-2">{t.timeline.emptyTitle}</h3>
            <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
              {t.timeline.emptySubtitle}
            </p>
            <Button onClick={() => setIsAdding(true)} variant="outline">{t.timeline.createFirst}</Button>
          </div>
        ) : (
          <div className="relative border-l-2 border-border/50 ml-4 md:ml-6 space-y-8 pb-8">
            {sortedEntries.map((entry: TimelineEntry, idx: number) => (
              <div key={entry.id} className="relative pl-8 md:pl-10 group animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${idx * 50}ms`, animationFillMode: 'both' }}>
                <div className={`absolute -left-[11px] top-1.5 w-5 h-5 rounded-full border-4 border-background flex items-center justify-center ${CATEGORY_COLORS[entry.category].split(' ')[0]}`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[entry.category].split(' ')[1]}`} style={{ backgroundColor: 'currentColor' }} />
                </div>
                
                <Card className="hover:border-primary/30 transition-colors shadow-sm overflow-hidden">
                  <div className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-semibold text-primary">
                          {format(parseISO(entry.eventDate), "MMMM d, yyyy")}
                        </span>
                        <span className="text-muted-foreground text-xs">&bull;</span>
                        <div className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${CATEGORY_COLORS[entry.category]}`}>
                          {CATEGORY_ICONS[entry.category]}
                          {t.timeline.categories[entry.category as keyof typeof t.timeline.categories] || entry.category.replace("_", " ")}
                        </div>
                      </div>
                      
                      <h4 className="text-lg font-bold text-foreground">{entry.title}</h4>
                      
                      {entry.description && (
                        <p className="text-muted-foreground text-sm leading-relaxed mt-2 whitespace-pre-wrap">
                          {entry.description}
                        </p>
                      )}
                    </div>
                    
                    <button 
                      onClick={() => handleDelete(entry.id)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0 md:opacity-0 group-hover:opacity-100 self-end md:self-start"
                      title={t.timeline.deleteEntry}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
