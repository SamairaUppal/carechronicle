import React, { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  UploadCloud, 
  FileText, 
  CheckCircle2, 
  MessageCircle, 
  AlertCircle, 
  Loader2, 
  Activity 
} from "lucide-react";
import { useI18n, LANG_INSTRUCTIONS } from "@/lib/i18n";

// Helper functions for parsing markdown-like structures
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

function SmartMarkdown({ content, listStyle = 'bullet' }: { content: string, listStyle?: 'bullet' | 'check' }) {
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
                  elements.push(<ListBlock key={`list-${j}`} items={[...listItems]} style={listStyle} />);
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
          elements.push(<ListBlock key={`list-end`} items={listItems} style={listStyle} />);
        }
        
        if (elements.length === 0 && block.trim() !== "") {
           return <p key={`p-fallback-${i}`} className="leading-relaxed">{parseInline(block)}</p>;
        }
        
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  )
}

function ListBlock({ items, style }: { items: string[], style: 'bullet' | 'check' }) {
  return (
    <ul className="space-y-3 my-2">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, '').trim();
        return (
          <li key={idx} className="flex items-start gap-3">
            {style === 'check' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-primary/70 shrink-0 mt-2 mx-1.5" />
            )}
            <div className="leading-relaxed">{parseInline(text)}</div>
          </li>
        )
      })}
    </ul>
  )
}

function KeyFindingsMarkdown({ content }: { content: string }) {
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
             inList = true;
             listItems.push(line);
          } else {
             if (inList && line.trim() !== "") {
                listItems[listItems.length - 1] += " " + line.trim();
             } else {
                if (inList) {
                  elements.push(<FindingsList key={`list-${j}`} items={[...listItems]} />);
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
          elements.push(<FindingsList key={`list-end`} items={listItems} />);
        }
        
        if (elements.length === 0 && block.trim() !== "") {
           return <p key={`p-fallback-${i}`} className="leading-relaxed">{parseInline(block)}</p>;
        }
        
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}

function FindingsList({ items }: { items: string[] }) {
  return (
    <div className="grid gap-3 my-3">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, '').trim();
        const isElevated = /\b(elevated|high|above)\b/i.test(text);
        const isLow = /\b(low|below)\b/i.test(text);
        const isNormal = /\b(normal|within range|unremarkable|negative)\b/i.test(text);
        
        return (
          <div key={idx} className="flex items-start sm:items-center justify-between flex-col sm:flex-row bg-card border border-border/50 p-4 rounded-xl gap-4 shadow-sm transition-all hover:border-primary/30">
            <div className="text-[15px] leading-relaxed flex-1">{parseInline(text)}</div>
            <div className="shrink-0 flex gap-2">
              {isElevated && <Badge className="bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20 shadow-none px-3 py-1">Elevated</Badge>}
              {isLow && <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 hover:bg-blue-500/20 shadow-none px-3 py-1">Low</Badge>}
              {isNormal && !isElevated && !isLow && <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20 shadow-none px-3 py-1">Normal</Badge>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function QuestionsMarkdown({ content }: { content: string }) {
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
             inList = true;
             listItems.push(line);
          } else {
             if (inList && line.trim() !== "") {
                listItems[listItems.length - 1] += " " + line.trim();
             } else {
                if (inList) {
                  elements.push(<QuestionsList key={`list-${j}`} items={[...listItems]} />);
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
          elements.push(<QuestionsList key={`list-end`} items={listItems} />);
        }
        
        if (elements.length === 0 && block.trim() !== "") {
           return <p key={`p-fallback-${i}`} className="leading-relaxed">{parseInline(block)}</p>;
        }
        
        return <div key={i} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}

function QuestionsList({ items }: { items: string[] }) {
  return (
    <div className="grid gap-3 my-3">
      {items.map((item, idx) => {
        const text = item.replace(/^(?:-\s|\*\s|\d+\.\s)/, '').trim();
        return (
          <div key={idx} className="flex items-start gap-3 bg-primary/5 border border-primary/10 p-4 rounded-xl transition-colors hover:bg-primary/10">
            <MessageCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="font-medium text-foreground leading-relaxed">{parseInline(text)}</div>
          </div>
        )
      })}
    </div>
  )
}

// Section Wrappers
function InfoSection({ section }: { section: { title: string, content: string } }) {
  return (
    <Card className="p-5 md:p-6 border-l-4 border-l-primary bg-card shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h3 className="text-xl font-semibold mb-4 text-foreground flex items-center gap-2">
        <FileText className="w-5 h-5 text-primary" />
        {section.title}
      </h3>
      <SmartMarkdown content={section.content} />
    </Card>
  )
}

function KeyFindingsSection({ section }: { section: { title: string, content: string } }) {
  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h3 className="text-xl font-semibold text-foreground flex items-center gap-2 px-1">
        <Activity className="w-5 h-5 text-primary" />
        {section.title}
      </h3>
      <KeyFindingsMarkdown content={section.content} />
    </div>
  )
}

function NextStepsSection({ section }: { section: { title: string, content: string } }) {
  return (
    <Card className="p-5 md:p-6 bg-secondary/30 border-border/50 animate-in fade-in slide-in-from-bottom-4 duration-500 shadow-sm">
      <h3 className="text-xl font-semibold mb-5 text-foreground flex items-center gap-2">
        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
        {section.title}
      </h3>
      <SmartMarkdown content={section.content} listStyle="check" />
    </Card>
  )
}

function QuestionsSection({ section }: { section: { title: string, content: string } }) {
  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h3 className="text-xl font-semibold text-foreground flex items-center gap-2 px-1">
        <MessageCircle className="w-5 h-5 text-primary" />
        {section.title}
      </h3>
      <QuestionsMarkdown content={section.content} />
    </div>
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
        result.push({ title: currentTitle || 'Overview', content: currentContent.join('\n') });
      }
      currentTitle = line.substring(3).trim();
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }
  
  if (currentTitle || currentContent.some(l => l.trim() !== '')) {
    result.push({ title: currentTitle || 'Overview', content: currentContent.join('\n') });
  }
  
  return result;
}

// Main Page Component
export default function ReportsPage() {
  const { t, lang } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'analyzing' | 'done' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [fullText, setFullText] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === 'analyzing' && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [fullText, status]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFile = (selectedFile: File) => {
    const validTypes = [
      'application/pdf', 
      'application/msword', 
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
      'text/plain', 
      'image/jpeg', 
      'image/png'
    ];
    if (!validTypes.includes(selectedFile.type)) {
      alert(t.reports.errorFileType);
      return;
    }
    setFile(selectedFile);
    startAnalysis(selectedFile);
  };

  const startAnalysis = async (selectedFile: File) => {
    setStatus('analyzing');
    setStatusMessage(t.reports.uploading);
    setFullText('');
    
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      
      const baseUrl = import.meta.env.BASE_URL || "/";
      const apiUrl = `${baseUrl}api/analyze-report`.replace(/\/\//g, "/") + `?lang=${lang}`;

      const response = await fetch(apiUrl, { 
        method: "POST", 
        body: formData 
      });

      if (!response.body) throw new Error("No response body");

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
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.type === "status") {
                // If it's a known generic state, we could translate it.
                // The backend sends dynamic status, we'll keep the string since it might be anything, but we can fallback
                setStatusMessage(parsed.message);
              } else if (parsed.type === "delta") {
                setFullText(prev => prev + (parsed.text || ""));
              } else if (parsed.type === "done") {
                setStatus('done');
              } else if (parsed.type === "error") {
                setStatus('error');
                setStatusMessage(parsed.message || t.reports.errorAnalysis);
              }
            } catch (e) {
              console.error("Failed to parse SSE", e);
            }
          }
        }
      }
      
      setStatus(prev => prev === 'error' ? 'error' : 'done');
    } catch (err) {
      console.error(err);
      setStatus('error');
      setStatusMessage(t.reports.errorConnect);
    }
  };

  const resetAnalysis = () => {
    setFile(null);
    setStatus('idle');
    setStatusMessage('');
    setFullText('');
  };

  const sections = React.useMemo(() => parseStreamedText(fullText), [fullText]);

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-20">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-8 md:py-12">
        {status === 'idle' ? (
          <>
            <div className="mb-10 text-center space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-2 text-primary shadow-sm rotate-3">
                <FileText className="w-8 h-8" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{t.reports.title}</h1>
              <p className="text-muted-foreground text-lg max-w-xl mx-auto">
                {t.reports.subtitle}
              </p>
            </div>

            <div 
              className={`border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all cursor-pointer animate-in fade-in slide-in-from-bottom-6 duration-700 delay-150 fill-mode-both ${
                isDragging ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border hover:border-primary/50 hover:bg-secondary/20'
              }`}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                onChange={handleFileSelect}
                accept=".pdf,.doc,.docx,.txt,image/jpeg,image/png"
              />
              <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm group-hover:scale-110 transition-transform">
                <UploadCloud className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2 text-foreground">{t.reports.dragDrop}</h3>
              <p className="text-muted-foreground mb-8">{t.reports.orBrowse}</p>
              
              <div className="flex flex-wrap justify-center gap-3">
                {t.reports.exampleTypes.map((type, i) => (
                  <Badge key={i} variant="secondary" className="px-3 py-1.5 text-xs font-medium bg-secondary/50">{type}</Badge>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-8">
                {t.reports.formats}
              </p>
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
                  <p className="text-sm text-muted-foreground truncate">
                    {file ? (file.size / 1024 / 1024).toFixed(2) : "0"} MB • {
                      status === 'analyzing' ? t.reports.analyzing : 
                      status === 'done' ? t.reports.complete : 
                      t.reports.failed
                    }
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 shrink-0">
                {status === 'analyzing' && (
                  <div className="flex items-center gap-2 text-sm font-medium text-primary bg-primary/10 px-3 py-1.5 rounded-full animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {statusMessage || t.reports.processing}
                  </div>
                )}
                {status !== 'analyzing' && (
                  <Button variant="outline" onClick={resetAnalysis} className="rounded-full shadow-sm text-sm">
                    {t.reports.analyzeAnother}
                  </Button>
                )}
              </div>
            </div>
            
            {status === 'error' && (
              <div className="p-6 bg-destructive/10 border border-destructive/20 rounded-2xl text-destructive text-center space-y-3 animate-in zoom-in-95 duration-300">
                <AlertCircle className="w-8 h-8 mx-auto" />
                <p className="font-medium text-base">{statusMessage || t.reports.errorAnalysis}</p>
                <Button variant="outline" className="mt-2 border-destructive/30 hover:bg-destructive hover:text-white transition-colors" onClick={resetAnalysis}>{t.reports.tryAgain}</Button>
              </div>
            )}

            {fullText && (
              <div className="space-y-10 pt-2">
                {sections.map((section, idx) => {
                  const title = section.title.toLowerCase();
                  if (title.includes('what this report shows') || title.includes('what this means') || title.includes('overview') || title.includes('summary') || title.includes('सारांश') || title.includes('अवलोकन') || title.includes('resumen') || title.includes('概览')) {
                    return <InfoSection key={idx} section={section} />
                  }
                  if (title.includes('findings') || title.includes('results') || title.includes('परिणाम') || title.includes('resultados') || title.includes('结果')) {
                    return <KeyFindingsSection key={idx} section={section} />
                  }
                  if (title.includes('steps') || title.includes('recommend') || title.includes('action') || title.includes('कदम') || title.includes('pasos') || title.includes('步骤')) {
                    return <NextStepsSection key={idx} section={section} />
                  }
                  if (title.includes('questions') || title.includes('ask') || title.includes('प्रश्न') || title.includes('preguntas') || title.includes('问题')) {
                    return <QuestionsSection key={idx} section={section} />
                  }
                  // default
                  return <InfoSection key={idx} section={section} />
                })}
                
                {status === 'analyzing' && (
                  <div className="flex justify-center p-4 text-muted-foreground animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-primary/60 mx-1"></span>
                    <span className="w-2 h-2 rounded-full bg-primary/60 mx-1 animate-pulse delay-75"></span>
                    <span className="w-2 h-2 rounded-full bg-primary/60 mx-1 animate-pulse delay-150"></span>
                  </div>
                )}

                <div ref={scrollRef} className="h-1" />
                
                {status === 'done' && (
                  <div className="text-center pt-8 pb-4 border-t border-border/50 mt-12 animate-in fade-in duration-700">
                    <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold flex items-center justify-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Medical Disclaimer
                    </p>
                    <p className="text-sm text-muted-foreground mt-3 max-w-lg mx-auto leading-relaxed">
                      {t.reports.disclaimer}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
