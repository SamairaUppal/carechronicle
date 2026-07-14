import React, { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, Paperclip, FileText, ChevronDown, ChevronUp, AlertCircle, Loader2 } from "lucide-react";
import { 
  useCreateThread, 
  useGetAssistantInfo,
  useGetThreadMessages,
  getGetThreadMessagesQueryKey
} from "@workspace/api-client-react";

type Citation = {
  index: number;
  filename?: string | null;
  quote?: string | null;
};

type LocalMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  citations?: Citation[];
  fileIds?: string[];
  isStreaming?: boolean;
};

const STARTER_QUESTIONS = [
  "What does my cholesterol result mean?",
  "Explain type 2 diabetes in simple terms",
  "What should I ask my doctor about before surgery?",
  "Help me understand my pathology report",
];

export default function ChatPage() {
  const { data: assistantInfo, isLoading: isInfoLoading } = useGetAssistantInfo();
  const createThread = useCreateThread();
  
  const [threadId, setThreadId] = useState<string | null>(null);
  
  // Use the hook as requested by requirements
  const { data: serverMessages } = useGetThreadMessages(threadId || "", {
    query: {
      enabled: !!threadId,
      queryKey: getGetThreadMessagesQueryKey(threadId || "")
    }
  });

  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync server messages on initial load (if any exist)
  useEffect(() => {
    if (serverMessages && serverMessages.length > 0 && messages.length === 0) {
      setMessages(serverMessages.map(sm => ({
        ...sm,
        citations: sm.citations || [],
        fileIds: sm.fileIds || []
      })));
    }
  }, [serverMessages]);

  useEffect(() => {
    // Scroll to bottom when messages change
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (assistantInfo?.ready && !threadId && !createThread.isPending) {
      createThread.mutate(undefined, {
        onSuccess: (data) => {
          setThreadId(data.threadId);
        }
      });
    }
  }, [assistantInfo?.ready, threadId]);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const baseUrl = import.meta.env.BASE_URL || "/";
      const uploadUrl = `${baseUrl}api/upload`.replace(/\/\//g, "/");
      
      const res = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });
      
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      return data.fileId;
    } catch (e) {
      console.error(e);
      alert("Failed to upload file");
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const handleSend = async (content: string) => {
    if (!content.trim() && !selectedFile) return;
    if (!threadId) return;

    let fileIdToAttach = null;
    if (selectedFile) {
      fileIdToAttach = await handleFileUpload(selectedFile);
      setSelectedFile(null); // clear after upload
    }

    const newMessage: LocalMessage = {
      id: Date.now().toString(),
      role: "user",
      content,
      createdAt: Date.now(),
      fileIds: fileIdToAttach ? [fileIdToAttach] : [],
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputValue("");
    setIsTyping(true);

    const assistantMsgId = (Date.now() + 1).toString();
    setMessages((prev) => [
      ...prev,
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        isStreaming: true,
        citations: [],
      },
    ]);

    try {
      const baseUrl = import.meta.env.BASE_URL || "/";
      const chatUrl = `${baseUrl}api/threads/${threadId}/messages`.replace(/\/\//g, "/");
      
      const response = await fetch(chatUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          content,
          fileIds: fileIdToAttach ? [fileIdToAttach] : undefined
        }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      setIsTyping(false); // Done "thinking", starting to stream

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
                setMessages((prev) => 
                  prev.map((msg) => 
                    msg.id === assistantMsgId 
                      ? { ...msg, content: msg.content + (parsed.text || "") }
                      : msg
                  )
                );
              } else if (parsed.type === "done") {
                setMessages((prev) => 
                  prev.map((msg) => 
                    msg.id === assistantMsgId 
                      ? { ...msg, isStreaming: false, citations: parsed.citations || [] }
                      : msg
                  )
                );
              } else if (parsed.type === "error") {
                console.error("Stream error:", parsed.message);
                setMessages((prev) => 
                  prev.map((msg) => 
                    msg.id === assistantMsgId 
                      ? { ...msg, isStreaming: false, content: msg.content + `\n\n[Error: ${parsed.message}]` }
                      : msg
                  )
                );
              }
            } catch (e) {
              console.error("Failed to parse SSE line", line, e);
            }
          }
        }
      }
    } catch (err) {
      console.error(err);
      setIsTyping(false);
      setMessages((prev) => 
        prev.map((msg) => 
          msg.id === assistantMsgId 
            ? { ...msg, isStreaming: false, content: "Sorry, I encountered an error while connecting to the server." }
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
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validTypes = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];
      if (!validTypes.includes(file.type)) {
        alert("Please select a PDF, DOC, DOCX, or TXT file.");
        return;
      }
      setSelectedFile(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background relative overflow-hidden">
      {!assistantInfo?.ready && !isInfoLoading && (
        <div className="absolute top-0 left-0 right-0 bg-destructive/10 text-destructive text-sm p-2 text-center flex items-center justify-center gap-2 z-50">
          <AlertCircle className="w-4 h-4" />
          Assistant is not ready or configured.
        </div>
      )}

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-8 scrollbar-hide">
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6 shadow-sm">
                <Loader2 className="w-8 h-8" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">HealthGuide AI</h1>
              <p className="text-muted-foreground max-w-md mb-10 text-lg">
                Your knowledgeable, calm medical assistant. How can I help you understand your health today?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {STARTER_QUESTIONS.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(q)}
                    className="text-left p-4 rounded-xl border bg-card hover:bg-secondary/50 hover:border-primary/30 transition-all shadow-sm group"
                    disabled={!threadId}
                  >
                    <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{q}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6 pb-20">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {isTyping && (
                <div className="flex gap-4 animate-in fade-in">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Loader2 className="w-4 h-4 text-primary animate-spin" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-primary mb-1">HealthGuide AI</span>
                    <div className="bg-secondary/40 text-muted-foreground px-4 py-3 rounded-2xl rounded-tl-none inline-block shadow-sm">
                      <span className="flex items-center gap-1">
                        Thinking<span className="animate-pulse">...</span>
                      </span>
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
                <FileText className="w-3.5 h-3.5 text-primary" />
                <span className="truncate max-w-[200px] text-xs">{selectedFile.name}</span>
                <button 
                  onClick={() => setSelectedFile(null)}
                  className="ml-1 text-muted-foreground hover:text-foreground"
                >
                  &times;
                </button>
              </Badge>
            </div>
          )}
          
          <div className="relative flex items-center shadow-lg rounded-full bg-card border">
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={onFileSelect}
              accept=".pdf,.doc,.docx,.txt"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="ml-2 rounded-full text-muted-foreground hover:text-primary shrink-0"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || !threadId}
            >
              <Paperclip className="w-5 h-5" />
            </Button>
            
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask about your symptoms, lab results, or medications..."
              className="border-0 bg-transparent shadow-none focus-visible:ring-0 px-3 h-14 text-base"
              disabled={!threadId}
            />
            
            <Button
              onClick={() => handleSend(inputValue)}
              disabled={(!inputValue.trim() && !selectedFile) || isUploading || !threadId}
              className="mr-2 rounded-full h-10 w-10 p-0 shrink-0"
            >
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <div className="text-center mt-2">
            <span className="text-[10px] text-muted-foreground">HealthGuide AI can make mistakes. Always consult your doctor for medical advice.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: LocalMessage }) {
  const isUser = message.role === "user";
  
  return (
    <div className={`flex gap-4 ${isUser ? "flex-row-reverse" : "flex-row"} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isUser ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground border"}`}>
        {isUser ? "U" : <Loader2 className="w-4 h-4" />}
      </div>
      
      <div className={`flex flex-col ${isUser ? "items-end" : "items-start"} max-w-[85%]`}>
        <span className="text-sm font-medium text-muted-foreground mb-1 px-1">
          {isUser ? "You" : "HealthGuide AI"}
        </span>
        
        <div className={`relative px-5 py-3.5 rounded-2xl shadow-sm ${
          isUser 
            ? "bg-primary text-primary-foreground rounded-tr-none" 
            : "bg-card border border-border/50 text-foreground rounded-tl-none"
        }`}>
          {message.fileIds && message.fileIds.length > 0 && isUser && (
            <div className="mb-2 flex items-center gap-1.5 text-primary-foreground/80 bg-primary-foreground/10 p-2 rounded-md w-fit">
              <FileText className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">Document attached</span>
            </div>
          )}
          
          <div className="prose-custom text-[15px] whitespace-pre-wrap leading-relaxed">
            {message.content}
            {message.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-primary/60 animate-pulse align-middle" />}
          </div>
        </div>
        
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-3 flex flex-col gap-2 w-full max-w-md">
            {message.citations.map((cit, idx) => (
              <CitationCard key={idx} citation={cit} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CitationCard({ citation }: { citation: Citation }) {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <div className="bg-secondary/30 border rounded-lg overflow-hidden transition-all">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between w-full p-2.5 text-left text-sm hover:bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="bg-primary/10 text-primary text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0">
            {citation.index}
          </span>
          <span className="font-medium text-muted-foreground truncate max-w-[200px]">
            {citation.filename || "Reference"}
          </span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      
      {expanded && citation.quote && (
        <div className="p-3 pt-0 text-sm text-muted-foreground border-t border-border/50 bg-secondary/10 italic">
          "{citation.quote}"
        </div>
      )}
    </div>
  );
}
