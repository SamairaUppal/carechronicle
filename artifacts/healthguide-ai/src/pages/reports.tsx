import React, { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  UploadCloud, FileText, CheckCircle2, MessageCircle, AlertCircle, Loader2,
  Activity, Clock, Trash2, ChevronDown, ChevronUp,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/* ───────── Markdown helpers (unchanged from original) ───────── */
function parseInline(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*"))
      return <em key={i} className="text-foreground">{part.slice(1, -1)}</em>;
    return <span key={i}>{part}</span>;
  });
}

function SmartMarkdown({ content, listStyle = "bullet" }: { content: string; listStyle?: "bullet" | "check" }) {
  const blocks = content.split("\n\n");
  return (
    <div className="space-y-4 text-muted-foreground text-[15px]">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        let inList = false;
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j];
          if (/^(?:-\s|\*\s|\d+\.\s)/.test(line.trim())) {
            if (!inList) inList = true;
            listItems.push(line);
          } else {
            if (inList && line.trim() !== "") { listItems[listItems.length - 1] += " " + line.trim(); }
            else {
              if (inList) { elements.push(<ListBlock key={`l-${j}`} items={[...listItems]} style={listStyle} />); listItems = []; inList = false; }
              if (line.trim()) elements.push(<p key={`p-${j}`} className="leading-relaxed">{parseInline(line)}</p>);
            }
          }
        }
        if (inList) elements.push(<ListBlock key="le" items={listItems} style={listStyle} />);
        if (!elements.length && block.trim()) return <p key={i} className="leading-relaxed">{parseInline(block)}</p>;
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}

function ListBlock({ items, style }: { items: string[]; style: "bullet" | "check" }) {
  return (
    <ul className="space-y-3 my-2">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, "").trim();
        return (
          <li key={idx} className="flex items-start gap-3">
            {style === "check" ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-primary/70 shrink-0 mt-2 mx-1.5" />}
            <div className="leading-relaxed">{parseInline(text)}</div>
          </li>
        );
      })}
    </ul>
  );
}

function KeyFindingsMarkdown({ content }: { content: string }) {
  const blocks = content.split("\n\n");
  return (
    <div className="space-y-4 text-muted-foreground text-[15px]">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        let inList = false;
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j];
          if (/^(?:-\s|\*\s|\d+\.\s)/.test(line.trim())) { inList = true; listItems.push(line); }
          else {
            if (inList && line.trim()) { listItems[listItems.length - 1] += " " + line.trim(); }
            else {
              if (inList) { elements.push(<FindingsList key={`fl-${j}`} items={[...listItems]} />); listItems = []; inList = false; }
              if (line.trim()) elements.push(<p key={`p-${j}`} className="leading-relaxed">{parseInline(line)}</p>);
            }
          }
        }
        if (inList) elements.push(<FindingsList key="fle" items={listItems} />);
        if (!elements.length && block.trim()) return <p key={i} className="leading-relaxed">{parseInline(block)}</p>;
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}

function FindingsList({ items }: { items: string[] }) {
  return (
    <div className="grid gap-3 my-3">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, "").trim();
        const isElevated = /\b(elevated|high|above)\b/i.test(text);
        const isLow = /\b(low|below)\b/i.test(text);
        const isNormal = /\b(normal|within range|unremarkable|negative)\b/i.test(text);
        return (
          <div key={idx} className="flex items-start sm:items-center justify-between flex-col sm:flex-row bg-card border border-border/50 p-4 rounded-xl gap-4 shadow-sm">
            <div className="text-[15px] leading-relaxed flex-1">{parseInline(text)}</div>
            <div className="shrink-0 flex gap-2">
              {isElevated && <Badge className="bg-destructive/10 text-destructive border-destructive/20 shadow-none px-3 py-1">Elevated</Badge>}
              {isLow && <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 shadow-none px-3 py-1">Low</Badge>}
              {isNormal && !isElevated && !isLow && <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 shadow-none px-3 py-1">Normal</Badge>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QuestionsMarkdown({ content }: { content: string }) {
  const blocks = content.split("\n\n");
  return (
    <div className="space-y-4 text-muted-foreground text-[15px]">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        let inList = false;
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j];
          if (/^(?:-\s|\*\s|\d+\.\s)/.test(line.trim())) { inList = true; listItems.push(line); }
          else {
            if (inList && line.trim()) { listItems[listItems.length - 1] += " " + line.trim(); }
            else {
              if (inList) { elements.push(<QuestionsList key={`ql-${j}`} items={[...listItems]} />); listItems = []; inList = false; }
              if (line.trim()) elements.push(<p key={`p-${j}`} className="leading-relaxed">{parseInline(line)}</p>);
            }
          }
        }
        if (inList) elements.push(<QuestionsList key="qle" items={listItems} />);
        if (!elements.length && block.trim()) return <p key={i} className="leading-relaxed">{parseInline(block)}</p>;
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}

function QuestionsList({ items }: { items: string[] }) {
  return (
    <div className="grid gap-3 my-3">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, "").trim();
        return (
          <div key={idx} className="flex items-start gap-3 bg-primary/5 border border-primary/10 p-4 rounded-xl hover:bg-primary/10 transition-colors">
            <MessageCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="font-medium text-foreground leading-relaxed">{parseInline(text)}</div>
          </div>
        );
      })}
    </div>
  );
}

function renderSection(section: { title: string; content: string }, idx: number) {
  const title = section.title.toLowerCase();
  if (title.includes("findings") || title.includes("results") || title.includes("परिणाम") || title.includes("resultados") || title.includes("结果"))
    return <div key={idx} className="space-y-4 animate-in fade-in duration-500"><h3 className="text-xl font-semibold text-foreground flex items-center gap-2 px-1"><Activity className="w-5 h-5 text-primary" />{section.title}</h3><KeyFindingsMarkdown content={section.content} /></div>;
  if (title.includes("steps") || title.includes("recommend") || title.includes("action") || title.includes("kदम") || title.includes("pasos") || title.includes("步骤"))
    return <Card key={idx} className="p-5 md:p-6 bg-secondary/30 border-border/50 animate-in fade-in duration-500 shadow-sm"><h3 className="text-xl font-semibold mb-5 text-foreground flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-500" />{section.title}</h3><SmartMarkdown content={section.content} listStyle="check" /></Card>;
  if (title.includes("questions") || title.includes("ask") || title.includes("प्रश्न") || title.includes("preguntas") || title.includes("问题"))
    return <div key={idx} className="space-y-4 animate-in fade-in duration-500"><h3 className="text-xl font-semibold text-foreground flex items-center gap-2 px-1"><MessageCircle className="w-5 h-5 text-primary" />{section.title}</h3><QuestionsMarkdown content={section.content} /></div>;
  return <Card key={idx} className="p-5 md:p-6 border-l-4 border-l-primary bg-card shadow-sm animate-in fade-in duration-500"><h3 className="text-xl font-semibold mb-4 text-foreground flex items-center gap-2"><FileText className="w-5 h-5 text-primary" />{section.title}</h3><SmartMarkdown content={section.content} /></Card>;
}

function parseStreamedText(text: string) {
  const result: { title: string; content: string }[] = [];
  const lines = text.split("\n");
  let currentTitle = "";
  let currentContent: string[] = [];
  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (currentTitle || currentContent.some(l => l.trim())) result.push({ title: currentTitle || "Overview", content: currentContent.join("\n") });
      currentTitle = line.substring(3).trim();
      currentContent = [];
    } else { currentContent.push(line); }
  }
  if (currentTitle || currentContent.some(l => l.trim())) result.push({ title: currentTitle || "Overview", content: currentContent.join("\n") });
  return result;
}

/* ───────── Saved Report Card ───────── */
interface SavedReport { id: number; fileName: string; aiAnalysis: string; createdAt: string }

function SavedReportCard({ report, onDelete }: { report: SavedReport; onDelete: (id: number) => void }) {
  const [expanded, setExpanded] = useState(false);
  const sections = React.useMemo(() => parseStreamedText(report.aiAnalysis), [report.aiAnalysis]);

  return (
    <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4">
        <button
          onClick={() => setExpanded(e => !e)}
          className="flex items-center gap-3 flex-1 min-w-0 text-left"
        >
          <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{report.fileName}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3" />
              {new Date(report.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground ml-2 shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />}
        </button>
        <button
          onClick={() => onDelete(report.id)}
          className="p-2 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors ml-2"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {expanded && (
        <div className="px-5 pb-6 pt-2 border-t border-border/40 space-y-8">
          {sections.map((s, i) => renderSection(s, i))}
        </div>
      )}
    </div>
  );
}

/* ───────── Main Page ───────── */
export default function ReportsPage() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<"upload" | "history">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "analyzing" | "done" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [fullText, setFullText] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: history, refetch: refetchHistory } = useQuery<SavedReport[]>({
    queryKey: ["report-history"],
    queryFn: async () => {
      const res = await fetch(`${base}/api/reports/history`);
      if (!res.ok) throw new Error("Failed to load history");
      return res.json();
    },
  });

  useEffect(() => {
    if (status === "analyzing" && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [fullText, status]);

  const handleFile = (selectedFile: File) => {
    const validTypes = ["application/pdf", "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain", "image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/tiff"];
    if (!validTypes.includes(selectedFile.type)) { alert(t.reports.errorFileType); return; }
    setFile(selectedFile);
    startAnalysis(selectedFile);
  };

  const startAnalysis = async (selectedFile: File) => {
    setStatus("analyzing");
    setStatusMessage(t.reports.uploading);
    setFullText("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const response = await fetch(`${base}/api/analyze-report?lang=${lang}`, { method: "POST", body: formData });
      if (!response.body) throw new Error("No body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.type === "status") setStatusMessage(parsed.text || parsed.message || "");
            else if (parsed.type === "delta") setFullText(prev => prev + (parsed.text || ""));
            else if (parsed.type === "done") {
              setStatus("done");
              // If the backend saved it (authenticated), refresh history
              if (parsed.savedId) refetchHistory();
            }
            else if (parsed.type === "error") { setStatus("error"); setStatusMessage(parsed.error || t.reports.errorAnalysis); }
          } catch { /* ignore */ }
        }
      }

      setStatus(prev => prev === "error" ? "error" : "done");
    } catch {
      setStatus("error");
      setStatusMessage(t.reports.errorConnect);
    }
  };

  const resetAnalysis = () => { setFile(null); setStatus("idle"); setStatusMessage(""); setFullText(""); };

  const deleteReport = async (id: number) => {
    await fetch(`${base}/api/reports/history/${id}`, { method: "DELETE" });
    refetchHistory();
  };

  const sections = React.useMemo(() => parseStreamedText(fullText), [fullText]);

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-20">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-8 md:py-12">
        {/* Tab Bar */}
        <div className="flex gap-1 mb-8 bg-secondary/30 p-1 rounded-xl w-fit">
          {(["upload", "history"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); if (tab === "history") refetchHistory(); }}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "upload" ? "Upload Report" : "History"}
            </button>
          ))}
        </div>

        {/* ── Upload Tab ── */}
        {activeTab === "upload" && (
          status === "idle" ? (
            <>
              <div className="mb-10 text-center space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-2 text-primary shadow-sm rotate-3">
                  <FileText className="w-8 h-8" />
                </div>
                <h1 className="text-3xl font-bold tracking-tight">{t.reports.title}</h1>
                <p className="text-muted-foreground text-lg max-w-xl mx-auto">{t.reports.subtitle}</p>
              </div>

              <div
                className={`border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all cursor-pointer ${
                  isDragging ? "border-primary bg-primary/5 scale-[1.01]" : "border-border hover:border-primary/50 hover:bg-secondary/20"
                }`}
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => { e.preventDefault(); setIsDragging(false); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input type="file" ref={fileInputRef} className="hidden" onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }} accept=".pdf,.doc,.docx,.txt,image/jpeg,image/png" />
                <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <UploadCloud className="w-10 h-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2 text-foreground">{t.reports.dragDrop}</h3>
                <p className="text-muted-foreground mb-8">{t.reports.orBrowse}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  {t.reports.exampleTypes.map((type, i) => <Badge key={i} variant="secondary" className="px-3 py-1.5 text-xs font-medium">{type}</Badge>)}
                </div>
                <p className="text-xs text-muted-foreground mt-8">{t.reports.formats}</p>
              </div>
            </>
          ) : (
            <div className="space-y-8 animate-in fade-in duration-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-card border border-border/50 rounded-2xl shadow-sm">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="overflow-hidden flex-1">
                    <h3 className="font-semibold text-foreground truncate">{file?.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {file ? (file.size / 1024 / 1024).toFixed(2) : "0"} MB • {
                        status === "analyzing" ? t.reports.analyzing : status === "done" ? t.reports.complete : t.reports.failed
                      }
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {status === "analyzing" && (
                    <div className="flex items-center gap-2 text-sm font-medium text-primary bg-primary/10 px-3 py-1.5 rounded-full animate-pulse">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {statusMessage || t.reports.processing}
                    </div>
                  )}
                  {status !== "analyzing" && (
                    <Button variant="outline" onClick={resetAnalysis} className="rounded-full shadow-sm text-sm">
                      {t.reports.analyzeAnother}
                    </Button>
                  )}
                </div>
              </div>

              {status === "error" && (
                <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-2xl text-destructive text-center space-y-3 animate-in zoom-in-95 duration-300">
                  <AlertCircle className="w-8 h-8 mx-auto" />
                  <p className="font-medium text-base">{statusMessage || t.reports.errorAnalysis}</p>
                  <Button variant="outline" className="mt-2 border-destructive/30 hover:bg-destructive hover:text-white" onClick={resetAnalysis}>{t.reports.tryAgain}</Button>
                </div>
              )}

              {fullText && (
                <div className="space-y-10 pt-2">
                  {sections.map((section, idx) => renderSection(section, idx))}
                  {status === "analyzing" && (
                    <div className="flex justify-center p-4 text-muted-foreground animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-primary/60 mx-1"></span>
                      <span className="w-2 h-2 rounded-full bg-primary/60 mx-1 animate-pulse delay-75"></span>
                      <span className="w-2 h-2 rounded-full bg-primary/60 mx-1 animate-pulse delay-150"></span>
                    </div>
                  )}
                  <div ref={scrollRef} className="h-1" />
                  {status === "done" && (
                    <div className="text-center pt-8 pb-4 border-t border-border/50 mt-12 animate-in fade-in duration-700">
                      <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold flex items-center justify-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5" />Medical Disclaimer
                      </p>
                      <p className="text-sm text-muted-foreground mt-3 max-w-lg mx-auto leading-relaxed">{t.reports.disclaimer}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        )}

        {/* ── History Tab ── */}
        {activeTab === "history" && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-foreground">Saved Reports</h2>
            {!history || history.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
                <p>No reports saved yet.</p>
                <p className="text-sm mt-1">Upload and analyze a report to see it here.</p>
              </div>
            ) : (
              history.map(report => (
                <SavedReportCard key={report.id} report={report} onDelete={deleteReport} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
