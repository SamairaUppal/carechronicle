import React, { useState, useRef, useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { 
  Pill, 
  Search, 
  Clock, 
  Loader2, 
  ArrowLeft, 
  TriangleAlert, 
  Info, 
  Activity, 
  ShieldAlert, 
  FileText, 
  Zap, 
  Lightbulb,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// Manual markdown parsing logic (similar to reports.tsx)
function parseInline(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={i} className="text-foreground">{part.slice(1, -1)}</em>;
    }
    return <span key={i}>{part}</span>;
  });
}

function SmartMarkdown({ content }: { content: string }) {
  const blocks = content.split('\n\n');
  return (
    <div className="space-y-4 text-muted-foreground text-[15px]">
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        
        const elements = [];
        let listItems: string[] = [];
        let inList = false;
        
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j];
          if (/^(?:-\s|\*\s|\d+\.\s)/.test(line.trim())) {
             if (!inList) inList = true;
             listItems.push(line);
          } else {
             if (inList && line.trim() !== "") {
                listItems[listItems.length - 1] += " " + line.trim();
             } else {
                if (inList) {
                  elements.push(<ListBlock key={`list-${j}`} items={[...listItems]} />);
                  listItems = [];
                  inList = false;
                }
                if (line.trim() !== "") {
                  elements.push(<p key={`p-${j}`} className="leading-relaxed">{parseInline(line)}</p>);
                }
             }
          }
        }
        if (inList) {
          elements.push(<ListBlock key={`list-end`} items={listItems} />);
        }
        
        if (elements.length === 0 && block.trim() !== "") {
           return <p key={`p-fallback-${i}`} className="leading-relaxed">{parseInline(block)}</p>;
        }
        
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  )
}

function ListBlock({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3 my-2">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, '').trim();
        return (
          <li key={idx} className="flex items-start gap-3">
            <span className="w-1.5 h-1.5 rounded-full bg-primary/70 shrink-0 mt-2 mx-1.5" />
            <div className="leading-relaxed">{parseInline(text)}</div>
          </li>
        )
      })}
    </ul>
  )
}

function parseStreamedText(text: string) {
  const result: { title: string, content: string }[] = [];
  const lines = text.split('\n');
  
  let currentTitle = '';
  let currentContent: string[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('## ')) {
      if (currentTitle || currentContent.some(l => l.trim() !== '')) {
        result.push({ title: currentTitle || 'Overview', content: currentContent.join('\n').trim() });
      }
      currentTitle = line.substring(3).trim();
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }
  
  if (currentTitle || currentContent.some(l => l.trim() !== '')) {
    result.push({ title: currentTitle || 'Overview', content: currentContent.join('\n').trim() });
  }
  
  return result;
}

const SECTION_STYLES: Record<string, { color: string, border: string, bg: string, icon: React.ReactNode }> = {
  "what it is": { color: "text-teal-500", border: "border-teal-500/30", bg: "bg-teal-500/10", icon: <Info className="w-5 h-5 text-teal-500" /> },
  "what it's used for": { color: "text-blue-500", border: "border-blue-500/30", bg: "bg-blue-500/10", icon: <Activity className="w-5 h-5 text-blue-500" /> },
  "dosage & serving": { color: "text-green-500", border: "border-green-500/30", bg: "bg-green-500/10", icon: <CheckCircle2 className="w-5 h-5 text-green-500" /> },
  "common side effects": { color: "text-amber-500", border: "border-amber-500/30", bg: "bg-amber-500/10", icon: <AlertCircle className="w-5 h-5 text-amber-500" /> },
  "serious warnings": { color: "text-rose-500", border: "border-rose-500/30", bg: "bg-rose-500/10", icon: <TriangleAlert className="w-5 h-5 text-rose-500" /> },
  "drug interactions": { color: "text-purple-500", border: "border-purple-500/30", bg: "bg-purple-500/10", icon: <Zap className="w-5 h-5 text-purple-500" /> },
  "prescription status": { color: "text-slate-400", border: "border-slate-500/30", bg: "bg-slate-500/10", icon: <FileText className="w-5 h-5 text-slate-400" /> },
  "tips for taking it": { color: "text-emerald-500", border: "border-emerald-500/30", bg: "bg-emerald-500/10", icon: <Lightbulb className="w-5 h-5 text-emerald-500" /> },
};

function getSectionStyle(title: string, t: any) {
  const lowerTitle = title.toLowerCase();
  
  if (lowerTitle.includes('what it is') || lowerTitle === t.medicines.sections.whatItIs.toLowerCase()) return SECTION_STYLES['what it is'];
  if (lowerTitle.includes('used for') || lowerTitle === t.medicines.sections.usedFor.toLowerCase()) return SECTION_STYLES["what it's used for"];
  if (lowerTitle.includes('dosage') || lowerTitle === t.medicines.sections.dosage.toLowerCase()) return SECTION_STYLES['dosage & serving'];
  if (lowerTitle.includes('side effect') || lowerTitle === t.medicines.sections.sideEffects.toLowerCase()) return SECTION_STYLES['common side effects'];
  if (lowerTitle.includes('warning') || lowerTitle === t.medicines.sections.warnings.toLowerCase()) return SECTION_STYLES['serious warnings'];
  if (lowerTitle.includes('interaction') || lowerTitle === t.medicines.sections.interactions.toLowerCase()) return SECTION_STYLES['drug interactions'];
  if (lowerTitle.includes('prescription') || lowerTitle === t.medicines.sections.prescription.toLowerCase()) return SECTION_STYLES['prescription status'];
  if (lowerTitle.includes('tip') || lowerTitle === t.medicines.sections.tips.toLowerCase()) return SECTION_STYLES['tips for taking it'];

  return { color: "text-primary", border: "border-primary/20", bg: "bg-primary/10", icon: <Info className="w-5 h-5 text-primary" /> };
}

function SectionCard({ section, isStreaming }: { section: { title: string, content: string }, isStreaming: boolean }) {
  const { t } = useI18n();
  const style = getSectionStyle(section.title, t);
  
  return (
    <Card className={`p-5 md:p-6 bg-card border ${style.border} shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-500`}>
      <h3 className={`text-xl font-semibold mb-4 flex items-center gap-2 ${style.color}`}>
        {style.icon}
        {section.title}
      </h3>
      <div className="relative">
        <SmartMarkdown content={section.content} />
        {isStreaming && (
          <span className="inline-block w-2 h-4 bg-primary/70 ml-1 animate-pulse align-middle" />
        )}
      </div>
    </Card>
  )
}

export default function MedicinesPage() {
  const { t, lang } = useI18n();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [status, setStatus] = useState<'idle' | 'searching' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState("");
  const [fullText, setFullText] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("carechronicle-medicine-history");
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse recent searches");
      }
    }
  }, []);

  useEffect(() => {
    if (status === 'searching' && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [fullText, status]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const saveRecentSearch = (term: string) => {
    const cleanTerm = term.trim();
    setRecentSearches(prev => {
      const filtered = prev.filter(t => t.toLowerCase() !== cleanTerm.toLowerCase());
      const next = [cleanTerm, ...filtered].slice(0, 6);
      localStorage.setItem("carechronicle-medicine-history", JSON.stringify(next));
      return next;
    });
  };

  const saveMedToDb = async (name: string, aiExplanation: string) => {
    try {
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      await fetch(`${base}/api/saved-medications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, aiExplanation, source: "lookup" }),
      });
    } catch {
      // non-critical — don't surface to user
    }
  };

  const handleSearch = async (e?: React.FormEvent, term?: string) => {
    if (e) e.preventDefault();
    
    const query = term || searchTerm;
    if (!query.trim()) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    
    setActiveSearch(query);
    setStatus('searching');
    setFullText('');
    setErrorMsg('');
    setSearchTerm(query);

    try {
      const baseUrl = import.meta.env.BASE_URL || "/";
      const apiUrl = `${baseUrl}api/medicines/lookup`.replace(/\/\//g, "/") + `?lang=${lang}`;

      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: query }),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok) {
        throw new Error("Failed to fetch");
      }

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.type === "delta") {
                accumulatedText += parsed.text || "";
                setFullText(prev => prev + (parsed.text || ""));
              } else if (parsed.type === "done") {
                setStatus('done');
                saveRecentSearch(query);
                saveMedToDb(query, accumulatedText);
              } else if (parsed.type === "error") {
                setStatus('error');
                setErrorMsg(parsed.error || t.medicines.errorFailed);
              }
            } catch (e) {
              console.error("Failed to parse SSE", e);
            }
          }
        }
      }
      
      // If loop exited normally without setting done/error explicitly
      setStatus(prev => {
        if (prev !== 'error' && prev !== 'done') {
          saveRecentSearch(query);
          saveMedToDb(query, accumulatedText);
          return 'done';
        }
        return prev;
      });
      
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      setStatus('error');
      setErrorMsg(t.medicines.errorFailed);
    }
  };

  const resetSearch = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setStatus('idle');
    setSearchTerm('');
    setActiveSearch('');
    setFullText('');
    setErrorMsg('');
  };

  const sections = React.useMemo(() => parseStreamedText(fullText), [fullText]);

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-20">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-8 md:py-12">
        
        {status === 'idle' ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="mb-10 text-center space-y-4">
              <div className="w-16 h-16 bg-teal-500/10 rounded-full flex items-center justify-center mx-auto mb-2 text-teal-500 shadow-sm">
                <Pill className="w-8 h-8" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{t.medicines.title}</h1>
              <p className="text-muted-foreground text-lg max-w-xl mx-auto">
                {t.medicines.subtitle}
              </p>
            </div>

            <Card className="mb-12 shadow-md border-primary/20 overflow-hidden bg-card/50 backdrop-blur-sm relative max-w-2xl mx-auto">
              <div className="absolute inset-0 bg-gradient-to-r from-teal-500/5 to-transparent pointer-events-none" />
              <form onSubmit={handleSearch} className="p-2 flex flex-col sm:flex-row items-center gap-2 relative z-10">
                <div className="relative flex-1 w-full">
                  <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder={t.medicines.placeholder}
                    className="pl-12 h-14 text-lg border-none bg-transparent shadow-none focus-visible:ring-0 w-full"
                  />
                </div>
                <Button 
                  type="submit" 
                  size="lg" 
                  disabled={!searchTerm.trim()}
                  className="h-12 px-8 rounded-xl font-semibold shadow-sm w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white"
                >
                  {t.medicines.search}
                </Button>
              </form>
            </Card>

            <div className="max-w-2xl mx-auto space-y-6">
              <h3 className="text-xl font-semibold border-b border-border/50 pb-3 flex items-center gap-2">
                <Clock className="w-5 h-5 text-muted-foreground" />
                {t.medicines.recentSearches}
              </h3>
              
              {recentSearches.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((term, idx) => (
                    <button
                      key={`${term}-${idx}`}
                      onClick={() => handleSearch(undefined, term)}
                      className="flex items-center gap-2 bg-secondary/50 hover:bg-secondary border border-border/50 px-4 py-2 rounded-full transition-all text-sm font-medium hover:border-teal-500/30 hover:text-teal-400 group animate-in fade-in"
                      style={{ animationDelay: `${idx * 50}ms`, animationFillMode: 'both' }}
                    >
                      <Search className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100" />
                      {term}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground border border-dashed border-border/50 rounded-2xl bg-secondary/10">
                  {t.medicines.noRecent}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-card border border-border/50 rounded-2xl shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-teal-500" />
              <div className="flex items-center gap-4 min-w-0 pl-2">
                <div className="w-12 h-12 bg-teal-500/10 rounded-xl flex items-center justify-center text-teal-500 shrink-0">
                  <Pill className="w-6 h-6" />
                </div>
                <div className="overflow-hidden flex-1">
                  <h3 className="text-xl font-bold text-foreground truncate">{activeSearch}</h3>
                  <p className="text-sm text-muted-foreground truncate flex items-center gap-2">
                    {status === 'searching' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-500" />
                        {t.medicines.searching}
                      </>
                    ) : (
                      "Medication Profile"
                    )}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center shrink-0">
                <Button variant="outline" onClick={resetSearch} className="rounded-full shadow-sm text-sm" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {t.medicines.search}
                </Button>
              </div>
            </div>
            
            {status === 'error' && (
              <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-2xl text-destructive text-center space-y-3 animate-in zoom-in-95 duration-300">
                <ShieldAlert className="w-8 h-8 mx-auto" />
                <p className="font-medium text-base">{errorMsg}</p>
                <Button variant="outline" className="mt-2 border-destructive/30 hover:bg-destructive hover:text-white transition-colors" onClick={() => handleSearch()}>
                  Try Again
                </Button>
              </div>
            )}

            {fullText && (
              <div className="space-y-6 pt-2">
                {sections.map((section, idx) => (
                  <SectionCard 
                    key={idx} 
                    section={section} 
                    isStreaming={status === 'searching' && idx === sections.length - 1} 
                  />
                ))}
                
                {status === 'searching' && sections.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground animate-pulse">
                    <Loader2 className="w-8 h-8 animate-spin mb-4 text-teal-500" />
                    <p>{t.medicines.searching}</p>
                  </div>
                )}

                <div ref={scrollRef} className="h-1" />
                
                {status === 'done' && (
                  <div className="flex flex-col items-center pt-8 pb-4 mt-12 animate-in fade-in duration-700">
                    <div className="p-6 bg-secondary/30 rounded-2xl border border-border/50 text-center max-w-2xl w-full mb-8">
                      <p className="text-sm text-muted-foreground leading-relaxed flex items-start gap-3 text-left">
                        <Info className="w-5 h-5 shrink-0 mt-0.5" />
                        {t.medicines.disclaimer}
                      </p>
                    </div>
                    <Button onClick={resetSearch} size="lg" className="rounded-xl px-8 font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm">
                      <Search className="w-4 h-4 mr-2" />
                      {t.medicines.lookUpAnother}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
