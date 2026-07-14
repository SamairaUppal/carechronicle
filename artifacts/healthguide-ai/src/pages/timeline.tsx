import React, { useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Calendar, Pill, Activity, Stethoscope, AlertTriangle, FileText, X, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListTimelineEntriesQueryKey } from "@workspace/api-client-react";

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

export default function TimelinePage() {
  const { data: entries, isLoading } = useListTimelineEntries();
  const createEntry = useCreateTimelineEntry();
  const deleteEntry = useDeleteTimelineEntry();
  const queryClient = useQueryClient();

  const [isAdding, setIsAdding] = useState(false);
  
  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [category, setCategory] = useState<TimelineEntryInputCategory>("appointment");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createEntry.mutate(
      { data: { title, description, eventDate: new Date(date).toISOString(), category } },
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
            <h1 className="text-3xl font-bold tracking-tight mb-2">Health Timeline</h1>
            <p className="text-muted-foreground text-lg">Keep track of your medical history chronologically.</p>
          </div>
          <Button onClick={() => setIsAdding(!isAdding)} className="rounded-full shadow-sm gap-2">
            {isAdding ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span className="hidden sm:inline">{isAdding ? "Cancel" : "Add Entry"}</span>
          </Button>
        </div>

        {isAdding && (
          <Card className="mb-8 p-6 animate-in slide-in-from-top-4 fade-in duration-300 shadow-md border-primary/20">
            <h3 className="text-lg font-semibold mb-4 text-foreground">New Timeline Entry</h3>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Title</label>
                  <Input 
                    value={title} 
                    onChange={e => setTitle(e.target.value)} 
                    placeholder="e.g. Annual Physical, Prescribed Lisinopril..."
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Date</label>
                  <Input 
                    type="date"
                    value={date} 
                    onChange={e => setDate(e.target.value)} 
                    required
                  />
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Category</label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(TimelineEntryCategory).map((cat) => (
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
                      {cat.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Notes (Optional)</label>
                <textarea 
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 min-h-[80px]"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Additional details..."
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={createEntry.isPending}>
                  {createEntry.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Entry"}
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
            <h3 className="text-xl font-semibold mb-2">No timeline entries yet</h3>
            <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
              Add your past appointments, medications, and diagnoses to build a comprehensive view of your health history.
            </p>
            <Button onClick={() => setIsAdding(true)} variant="outline">Create your first entry</Button>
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
                          {entry.category.replace("_", " ")}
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
                      title="Delete entry"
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
