import React, { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Send, Paperclip, FileText, ImageIcon, ChevronDown, ChevronUp, AlertCircle, Loader2,
  Aperture, PlusSquare, MessageSquare, Trash2, ChevronLeft, ChevronRight,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/* ───────── Types ───────── */
type Citation = { index: number; filename?: string | null; quote?: string | null };

type LocalMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  citations?: Citation[];
  fileIds?: string[];
  isStreaming?: boolean;
};

type Conversation = { id: number; title: string; openaiThreadId: string; updatedAt: string; createdAt: string };

/* ───────── Helpers ───────── */
function relativeTime(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const h = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (diff < 60000) return "just now";
  if (h < 24) return `${h}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(d).toLocaleDateString();
}

/* ───────── Main Page ───────── */
export default function ChatPage() {
  const { t, lang } = useI18n();

  /* Conversation state */
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  /* Message state */
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  /* Input state */
  const [inputValue, setInputValue] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* Load conversations on mount */
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${base}/api/conversations`);
        if (!res.ok) throw new Error();
        const data: Conversation[] = await res.json();
        setConversations(data);
        if (data.length > 0) {
          setActiveConvId(data[0].id);
        }
      } catch {
        // silent
      } finally {
        setLoadingConvs(false);
      }
    })();
  }, []);

  /* Load messages when active conversation changes */
  useEffect(() => {
    if (!activeConvId) { setMessages([]); return; }
    setLoadingMsgs(true);
    (async () => {
      try {
        const res = await fetch(`${base}/api/conversations/${activeConvId}/messages`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        setMessages(data.map((m: any) => ({
          id: String(m.id),
          role: m.role,
          content: m.content,
          createdAt: new Date(m.createdAt).getTime(),
          citations: m.citations || [],
          fileIds: m.fileIds || [],
        })));
      } catch {
        setMessages([]);
      } finally {
        setLoadingMsgs(false);
      }
    })();
  }, [activeConvId]);

  /* Scroll to bottom */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  /* Create new conversation */
  const createConversation = useCallback(async () => {
    const res = await fetch(`${base}/api/conversations`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to create conversation");
    const conv: Conversation = await res.json();
    setConversations(prev => [conv, ...prev]);
    setActiveConvId(conv.id);
    setMessages([]);
    return conv;
  }, []);

  /* Delete conversation */
  const deleteConversation = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch(`${base}/api/conversations/${id}`, { method: "DELETE" });
    setConversations(prev => prev.filter(c => c.id !== id));
    if (activeConvId === id) {
      const remaining = conversations.filter(c => c.id !== id);
      setActiveConvId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  /* File upload */
  const handleFileUpload = async (file: File): Promise<string | null> => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${base}/api/upload`, { method: "POST", body: formData });
      if (!res.ok) throw new Error();
      const data = await res.json();
      return data.fileId;
    } catch {
      alert(t.chat.errorUpload);
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  /* Send message */
  const handleSend = async (content: string) => {
    if (!content.trim() && !selectedFile) return;

    // Ensure we have an active conversation
    let convId = activeConvId;
    if (!convId) {
      try {
        const conv = await createConversation();
        convId = conv.id;
      } catch {
        return;
      }
    }

    let fileIdToAttach: string | null = null;
    let fileIsImage = false;
    if (selectedFile) {
      fileIsImage = selectedFile.type.startsWith("image/");
      fileIdToAttach = await handleFileUpload(selectedFile);
      setSelectedFile(null);
    }

    const newMessage: LocalMessage = {
      id: Date.now().toString(),
      role: "user",
      content,
      createdAt: Date.now(),
      fileIds: fileIdToAttach ? [fileIdToAttach] : [],
    };

    setMessages(prev => [...prev, newMessage]);
    setInputValue("");
    setIsTyping(true);

    const assistantMsgId = (Date.now() + 1).toString();
    setMessages(prev => [
      ...prev,
      { id: assistantMsgId, role: "assistant", content: "", createdAt: Date.now(), isStreaming: true, citations: [] },
    ]);

    try {
      const response = await fetch(
        `${base}/api/conversations/${convId}/messages?lang=${lang}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content,
            fileIds: fileIdToAttach && !fileIsImage ? [fileIdToAttach] : [],
            imageFileIds: fileIdToAttach && fileIsImage ? [fileIdToAttach] : [],
          }),
        }
      );

      if (!response.body) throw new Error("No body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      setIsTyping(false);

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
            if (parsed.type === "delta") {
              setMessages(prev =>
                prev.map(msg =>
                  msg.id === assistantMsgId
                    ? { ...msg, content: msg.content + (parsed.text || "") }
                    : msg
                )
              );
            } else if (parsed.type === "done") {
              setMessages(prev =>
                prev.map(msg =>
                  msg.id === assistantMsgId
                    ? { ...msg, isStreaming: false, citations: parsed.citations || [] }
                    : msg
                )
              );
              // Update conversation title in list (backend auto-sets it)
              const updatedRes = await fetch(`${base}/api/conversations`);
              if (updatedRes.ok) {
                const updated: Conversation[] = await updatedRes.json();
                setConversations(updated);
              }
            } else if (parsed.type === "error") {
              setMessages(prev =>
                prev.map(msg =>
                  msg.id === assistantMsgId
                    ? { ...msg, isStreaming: false, content: msg.content + `\n\n[Error]` }
                    : msg
                )
              );
            }
          } catch {
            // ignore parse errors
          }
        }
      }
    } catch {
      setIsTyping(false);
      setMessages(prev =>
        prev.map(msg =>
          msg.id === assistantMsgId
            ? { ...msg, isStreaming: false, content: t.chat.errorServer }
            : msg
        )
      );
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(inputValue);
    }
  };

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const file = e.target.files[0];
      const isImage = file.type.startsWith("image/");
      const isDoc = ["application/pdf", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"].includes(file.type);
      if (!isImage && !isDoc) { alert(t.chat.errorFileType); return; }
      setSelectedFile(file);
    }
  };

  return (
    <div className="flex h-full bg-background overflow-hidden">
      {/* ── Conversation Sidebar ── */}
      <div
        className={`hidden md:flex flex-col border-r border-border/40 bg-card/50 transition-all duration-200 shrink-0 ${
          sidebarOpen ? "w-56" : "w-0 overflow-hidden border-r-0"
        }`}
      >
        <div className="flex items-center justify-between px-3 py-3 border-b border-border/40">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Chats</span>
          <button
            onClick={createConversation}
            className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="New Chat"
          >
            <PlusSquare className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loadingConvs ? (
            <div className="flex justify-center py-6"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-muted-foreground px-3 py-4 text-center">No conversations yet</p>
          ) : (
            conversations.map(conv => (
              <div
                key={conv.id}
                onClick={() => setActiveConvId(conv.id)}
                className={`group flex items-start justify-between gap-1 px-3 py-2.5 cursor-pointer transition-colors ${
                  activeConvId === conv.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{conv.title}</p>
                  <p className="text-[10px] text-muted-foreground/70 mt-0.5">{relativeTime(conv.updatedAt)}</p>
                </div>
                <button
                  onClick={e => deleteConversation(conv.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-destructive transition-all shrink-0 mt-0.5"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Main Chat Area ── */}
      <div className="flex flex-col flex-1 min-w-0 relative overflow-hidden">
        {/* Toggle sidebar button */}
        <button
          onClick={() => setSidebarOpen(o => !o)}
          className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 w-5 h-10 bg-card border border-border/50 border-l-0 rounded-r-md items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          {sidebarOpen ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </button>

        {/* Chat messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-8 scrollbar-hide">
          <div className="max-w-3xl mx-auto flex flex-col gap-6">
            {!activeConvId && !loadingConvs ? (
              /* Welcome / empty state */
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6 shadow-sm">
                  <Aperture className="w-8 h-8" />
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">{t.chat.title}</h1>
                <p className="text-muted-foreground max-w-md mb-10 text-lg">{t.chat.subtitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                  {t.chat.starters.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => handleSend(q)}
                      className="text-left p-4 rounded-xl border bg-card hover:bg-secondary/50 hover:border-primary/30 transition-all shadow-sm group"
                    >
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{q}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : loadingMsgs ? (
              <div className="flex justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
            ) : messages.length === 0 ? (
              /* New conversation empty state */
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
                <MessageSquare className="w-12 h-12 text-primary/30 mb-4" />
                <p className="text-muted-foreground">New conversation — send your first message</p>
              </div>
            ) : (
              <div className="flex flex-col gap-6 pb-20">
                {messages.map(msg => <MessageBubble key={msg.id} message={msg} />)}
                {isTyping && (
                  <div className="flex gap-4 animate-in fade-in">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Loader2 className="w-4 h-4 text-primary animate-spin" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-primary mb-1">{t.chat.title}</span>
                      <div className="bg-secondary/40 text-muted-foreground px-4 py-3 rounded-2xl rounded-tl-none inline-block shadow-sm">
                        <span className="flex items-center gap-1">{t.chat.thinking}<span className="animate-pulse">...</span></span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-6 bg-gradient-to-t from-background via-background to-transparent pt-10">
          <div className="max-w-3xl mx-auto relative">
            {selectedFile && (
              <div className="absolute -top-12 left-0 right-0 flex items-center">
                <Badge variant="secondary" className="px-3 py-1.5 flex items-center gap-2 shadow-sm border">
                  {selectedFile && /\.(png|jpe?g|webp|gif|bmp|tiff)$/i.test(selectedFile.name)
                    ? <ImageIcon className="w-3.5 h-3.5 text-primary" />
                    : <FileText className="w-3.5 h-3.5 text-primary" />}
                  <span className="truncate max-w-[200px] text-xs">{selectedFile.name}</span>
                  <button onClick={() => setSelectedFile(null)} className="ml-1 text-muted-foreground hover:text-foreground">&times;</button>
                </Badge>
              </div>
            )}
            <div className="relative flex items-center shadow-lg rounded-full bg-card border">
              <input type="file" ref={fileInputRef} className="hidden" onChange={onFileSelect} accept=".pdf,.doc,.docx,.txt,image/*" />
              <Button
                type="button" variant="ghost" size="icon"
                className="ml-2 rounded-full text-muted-foreground hover:text-primary shrink-0"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                <Paperclip className="w-5 h-5" />
              </Button>
              <Input
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={t.chat.placeholder}
                className="border-0 bg-transparent shadow-none focus-visible:ring-0 px-3 h-14 text-base"
              />
              <Button
                onClick={() => handleSend(inputValue)}
                disabled={(!inputValue.trim() && !selectedFile) || isUploading}
                className="mr-2 rounded-full h-10 w-10 p-0 shrink-0"
              >
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
            <div className="text-center mt-2">
              <span className="text-[10px] text-muted-foreground">{t.chat.disclaimer}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────── MessageBubble ───────── */
function MessageBubble({ message }: { message: LocalMessage }) {
  const { t } = useI18n();
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-4 ${isUser ? "flex-row-reverse" : "flex-row"} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isUser ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground border"}`}>
        {isUser ? "U" : <Aperture className="w-4 h-4" />}
      </div>
      <div className={`flex flex-col ${isUser ? "items-end" : "items-start"} max-w-[85%]`}>
        <span className="text-sm font-medium text-muted-foreground mb-1 px-1">
          {isUser ? "You" : t.chat.title}
        </span>
        <div className={`relative px-5 py-3.5 rounded-2xl shadow-sm ${
          isUser
            ? "bg-primary text-primary-foreground rounded-tr-none"
            : "bg-card border border-border/50 text-foreground rounded-tl-none"
        }`}>
          {message.fileIds && message.fileIds.length > 0 && isUser && (
            <div className="mb-2 flex items-center gap-1.5 text-primary-foreground/80 bg-primary-foreground/10 p-2 rounded-md w-fit">
              <FileText className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">{t.chat.documentAttached}</span>
            </div>
          )}
          <div className="prose-custom text-[15px] whitespace-pre-wrap leading-relaxed">
            {message.content}
            {message.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-primary/60 animate-pulse align-middle" />}
          </div>
        </div>
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-3 flex flex-col gap-2 w-full max-w-md">
            {message.citations.map((cit, idx) => <CitationCard key={idx} citation={cit} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function CitationCard({ citation }: { citation: Citation }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-secondary/30 border rounded-lg overflow-hidden transition-all">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between w-full p-2.5 text-left text-sm hover:bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="bg-primary/10 text-primary text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0">{citation.index}</span>
          <span className="font-medium text-muted-foreground truncate max-w-[200px]">{citation.filename || t.chat.reference}</span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {expanded && citation.quote && (
        <div className="p-3 pt-0 text-sm text-muted-foreground border-t border-border/50 bg-secondary/10 italic">"{citation.quote}"</div>
      )}
    </div>
  );
}
