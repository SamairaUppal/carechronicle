import React, { useState } from "react";
import { 
  useListDictionaryEntries,
  DictionaryEntry
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, BookOpen, Loader2, Volume2, ArrowRight } from "lucide-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { getListDictionaryEntriesQueryKey } from "@workspace/api-client-react";
import { useI18n, LANG_INSTRUCTIONS } from "@/lib/i18n";

export default function DictionaryPage() {
  const { t, lang } = useI18n();
  const [searchTerm, setSearchTerm] = useState("");
  const { data: recentEntries, isLoading } = useListDictionaryEntries();
  const queryClient = useQueryClient();

  const lookupTerm = useMutation({
    mutationFn: async (data: { term: string }) => {
      const baseUrl = import.meta.env.BASE_URL || "/";
      const lookupUrl = `${baseUrl}api/dictionary/lookup`.replace(/\/\//g, "/") + `?lang=${lang}`;
      
      const res = await fetch(lookupUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error("Lookup failed");
      return res.json() as Promise<DictionaryEntry>;
    },
    onSuccess: () => {
      setSearchTerm("");
      queryClient.invalidateQueries({ queryKey: getListDictionaryEntriesQueryKey() });
    }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;

    lookupTerm.mutate({ term: searchTerm });
  };

  const handleRecentClick = (term: string) => {
    lookupTerm.mutate({ term });
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto pb-20">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-8 md:py-12">
        
        <div className="mb-10 text-center space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-2 text-primary shadow-sm rotate-3">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{t.dictionary.title}</h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            {t.dictionary.subtitle}
          </p>
        </div>

        <Card className="mb-12 shadow-md border-primary/20 overflow-hidden bg-card/50 backdrop-blur-sm relative">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent pointer-events-none" />
          <form onSubmit={handleSearch} className="p-2 flex items-center gap-2 relative z-10">
            <div className="relative flex-1">
              <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder={t.dictionary.placeholder}
                className="pl-12 h-14 text-lg border-none bg-transparent shadow-none focus-visible:ring-0"
              />
            </div>
            <Button 
              type="submit" 
              size="lg" 
              disabled={lookupTerm.isPending || !searchTerm.trim()}
              className="h-12 px-8 rounded-xl font-semibold shadow-sm"
            >
              {lookupTerm.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : t.dictionary.define}
            </Button>
          </form>
        </Card>

        {lookupTerm.isPending && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground animate-in fade-in">
            <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
            <p>{t.dictionary.loading}</p>
          </div>
        )}

        {lookupTerm.data && !lookupTerm.isPending && (
          <div className="mb-12 animate-in slide-in-from-bottom-8 fade-in duration-500">
            <DictionaryResultCard entry={lookupTerm.data} />
          </div>
        )}

        <div className="space-y-6">
          <h3 className="text-xl font-semibold border-b pb-2 flex items-center gap-2">
            <ClockIcon className="w-5 h-5 text-muted-foreground" />
            {t.dictionary.recentSearches}
          </h3>
          
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-32 rounded-xl bg-secondary/50 animate-pulse" />
              ))}
            </div>
          ) : recentEntries && recentEntries.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentEntries.filter(e => e.id !== lookupTerm.data?.id).map((entry, idx) => (
                <button
                  key={entry.id}
                  onClick={() => handleRecentClick(entry.term)}
                  className="text-left bg-card hover:bg-secondary/40 border p-5 rounded-xl transition-all shadow-sm hover:shadow-md hover:border-primary/30 group animate-in fade-in"
                  style={{ animationDelay: `${idx * 50}ms`, animationFillMode: 'both' }}
                >
                  <h4 className="font-bold text-lg mb-1 group-hover:text-primary transition-colors flex justify-between items-center">
                    {entry.term}
                    <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all text-primary" />
                  </h4>
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {entry.simpleExplanation}
                  </p>
                </button>
              ))}
            </div>
          ) : (
             <div className="text-center py-12 text-muted-foreground border border-dashed rounded-xl">
               {t.dictionary.noRecent}
             </div>
          )}
        </div>

      </div>
    </div>
  );
}

function DictionaryResultCard({ entry }: { entry: DictionaryEntry }) {
  const { t } = useI18n();
  return (
    <Card className="overflow-hidden border-2 border-primary/20 shadow-lg relative">
      <div className="absolute top-0 left-0 w-2 h-full bg-primary" />
      <div className="p-6 md:p-8 pl-8 md:pl-10">
        <div className="flex flex-col md:flex-row md:items-end gap-4 mb-6 justify-between border-b pb-6">
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-foreground tracking-tight mb-2">
              {entry.term}
            </h2>
            {entry.pronunciation && (
              <div className="flex items-center gap-2 text-primary font-medium bg-primary/10 w-fit px-3 py-1 rounded-full text-sm">
                <Volume2 className="w-4 h-4" />
                <span>{entry.pronunciation}</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          <div className="md:col-span-3 space-y-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">{t.dictionary.simpleExplanation}</h3>
              <p className="text-lg leading-relaxed text-foreground font-medium">
                {entry.simpleExplanation}
              </p>
            </div>
            
            <div className="bg-secondary/30 p-5 rounded-xl border border-border/50">
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">{t.dictionary.clinicalDefinition}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {entry.definition}
              </p>
            </div>
          </div>
          
          <div className="md:col-span-2">
            {entry.relatedTerms && entry.relatedTerms.length > 0 && (
              <div className="bg-card p-5 rounded-xl border h-full">
                <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-4">{t.dictionary.relatedTerms}</h3>
                <div className="flex flex-wrap gap-2">
                  {entry.relatedTerms.map((t, i) => (
                    <Badge key={i} variant="secondary" className="px-3 py-1 text-sm bg-secondary/60 hover:bg-secondary cursor-default">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function ClockIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
