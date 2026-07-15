import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  MessageSquare,
  FileText,
  Clock,
  Pill,
  PlusCircle,
  Upload,
  BookOpen,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { DASHBOARD } from "@/lib/ui-strings";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

interface DashboardData {
  conversations: { id: number; title: string; updatedAt: string }[];
  reports: { id: number; fileName: string; createdAt: string }[];
  timeline: { id: number; title: string; eventDate: string; category: string }[];
  medications: { id: number; name: string; createdAt: string }[];
}

function relativeTime(dateStr: string) {
  const date = new Date(dateStr);
  const now = Date.now();
  const diff = now - date.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

function greeting(name?: string | null) {
  const hour = new Date().getHours();
  const time =
    hour < 12 ? DASHBOARD.morning : hour < 17 ? DASHBOARD.afternoon : DASHBOARD.evening;
  const firstName = name?.split(" ")[0]?.trim();
  if (!firstName) return DASHBOARD.greetingGeneric;
  return `Good ${time}, ${firstName}!`;
}

function SectionCard({
  title,
  icon: Icon,
  viewAllHref,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  viewAllHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/40">
        <div className="flex items-center gap-2 text-foreground font-semibold">
          <Icon className="w-4 h-4 text-primary" />
          {title}
        </div>
        <Link
          href={viewAllHref}
          className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
        >
          {DASHBOARD.viewAll}
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <div className="divide-y divide-border/30">{children}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="px-5 py-8 text-center text-sm text-muted-foreground">{message}</div>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await fetch(`${base}/api/dashboard`);
      if (!res.ok) throw new Error("Failed to load dashboard");
      return res.json();
    },
  });

  const { data: dbUser } = useQuery<{ name?: string | null }>({
    queryKey: ["users/me"],
    queryFn: () => fetch(`${base}/api/users/me`).then(r => r.json()),
    staleTime: 30_000,
  });

  const quickActions = [
    { label: DASHBOARD.newChat, icon: MessageSquare, href: "/chat" },
    { label: DASHBOARD.uploadReport, icon: Upload, href: "/reports" },
    { label: DASHBOARD.addTimeline, icon: PlusCircle, href: "/timeline" },
    { label: DASHBOARD.lookUpMedicine, icon: Pill, href: "/medicines" },
    { label: DASHBOARD.medicalDictionary, icon: BookOpen, href: "/dictionary" },
  ];

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-8 space-y-8">
        {/* Greeting */}
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {greeting(dbUser?.name)}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Here's your health overview.
          </p>
        </div>

        {/* Quick Actions */}
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-3">
            {DASHBOARD.quickActions}
          </p>
          <div className="flex flex-wrap gap-2">
            {quickActions.map(({ label, icon: Icon, href }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-2 px-4 py-2 bg-card border border-border/50 rounded-full text-sm font-medium text-foreground hover:border-primary/40 hover:bg-secondary/30 transition-colors"
              >
                <Icon className="w-4 h-4 text-primary" />
                {label}
              </Link>
            ))}
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            Loading…
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Recent Conversations */}
            <SectionCard
              title={DASHBOARD.recentChats}
              icon={MessageSquare}
              viewAllHref="/chat"
            >
              {!data?.conversations.length ? (
                <EmptyState message={DASHBOARD.noChats} />
              ) : (
                data.conversations.map((c) => (
                  <Link
                    key={c.id}
                    href="/chat"
                    className="flex items-center justify-between px-5 py-3 hover:bg-secondary/30 transition-colors"
                  >
                    <span className="text-sm text-foreground truncate flex-1">{c.title}</span>
                    <span className="text-xs text-muted-foreground ml-3 shrink-0">
                      {relativeTime(c.updatedAt)}
                    </span>
                  </Link>
                ))
              )}
            </SectionCard>

            {/* Recent Reports */}
            <SectionCard
              title={DASHBOARD.recentReports}
              icon={FileText}
              viewAllHref="/reports"
            >
              {!data?.reports.length ? (
                <EmptyState message={DASHBOARD.noReports} />
              ) : (
                data.reports.map((r) => (
                  <Link
                    key={r.id}
                    href="/reports"
                    className="flex items-center justify-between px-5 py-3 hover:bg-secondary/30 transition-colors"
                  >
                    <span className="text-sm text-foreground truncate flex-1">{r.fileName}</span>
                    <span className="text-xs text-muted-foreground ml-3 shrink-0">
                      {relativeTime(r.createdAt)}
                    </span>
                  </Link>
                ))
              )}
            </SectionCard>

            {/* Health Timeline */}
            <SectionCard
              title={DASHBOARD.recentTimeline}
              icon={Clock}
              viewAllHref="/timeline"
            >
              {!data?.timeline.length ? (
                <EmptyState message={DASHBOARD.noTimeline} />
              ) : (
                data.timeline.map((e) => (
                  <Link
                    key={e.id}
                    href="/timeline"
                    className="flex items-center justify-between px-5 py-3 hover:bg-secondary/30 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-foreground truncate block">{e.title}</span>
                      <span className="text-xs text-muted-foreground capitalize">{e.category.replace("_", " ")}</span>
                    </div>
                    <span className="text-xs text-muted-foreground ml-3 shrink-0">{e.eventDate}</span>
                  </Link>
                ))
              )}
            </SectionCard>

            {/* Saved Medications */}
            <SectionCard
              title={DASHBOARD.savedMeds}
              icon={Pill}
              viewAllHref="/medicines"
            >
              {!data?.medications.length ? (
                <EmptyState message={DASHBOARD.noMeds} />
              ) : (
                data.medications.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-5 py-3"
                  >
                    <span className="text-sm text-foreground truncate flex-1">{m.name}</span>
                    <span className="text-xs text-muted-foreground ml-3 shrink-0">
                      {relativeTime(m.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}
