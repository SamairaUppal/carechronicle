import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { MessageSquare, Clock, BookOpen, Moon, Sun, Aperture, FileText, ChevronDown, Pill, LayoutDashboard, Settings, LogOut } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "./theme-provider";
import { useI18n, LANGUAGES, type Lang } from "@/lib/i18n";
import { useUser, useClerk } from "@clerk/react";
import { UserSync } from "./user-sync";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function LanguagePicker() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGUAGES.find(l => l.code === lang)!;

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-2.5 w-full rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors text-sm"
      >
        <span className="text-base leading-none">{current.flag}</span>
        <span className="flex-1 text-left">{current.native}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 right-0 mb-1 bg-popover border border-border/60 rounded-lg shadow-xl overflow-hidden z-50">
          {LANGUAGES.map(l => (
            <button
              key={l.code}
              onClick={() => { setLang(l.code as Lang); setOpen(false); }}
              className={`flex items-center gap-3 w-full px-3 py-2.5 text-sm transition-colors text-left
                ${lang === l.code
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
            >
              <span className="text-base leading-none">{l.flag}</span>
              <div className="flex flex-col">
                <span className="font-medium leading-tight">{l.native}</span>
                {l.native !== l.label && <span className="text-xs opacity-60">{l.label}</span>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserSection() {
  const { user } = useUser();
  const { signOut } = useClerk();

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const { data: dbUser } = useQuery<{ name?: string | null }>({
    queryKey: ["users/me"],
    queryFn: () => fetch(`${base}/api/users/me`).then(r => r.json()),
    staleTime: 30_000,
  });

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const displayName = dbUser?.name || email.split("@")[0] || "Account";
  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-8 h-8 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0">
          {initials || "?"}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
          {email && <p className="text-xs text-muted-foreground truncate">{email}</p>}
        </div>
      </div>
      <button
        onClick={() => signOut({ redirectUrl: basePath || "/" })}
        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0"
        title="Sign out"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  const navItems = [
    { href: "/dashboard",  label: t.nav.dashboard,   icon: LayoutDashboard },
    { href: "/chat",       label: t.nav.chat,         icon: MessageSquare },
    { href: "/reports",    label: t.nav.reports,      icon: FileText },
    { href: "/medicines",  label: t.nav.medicines,    icon: Pill },
    { href: "/timeline",   label: t.nav.timeline,     icon: Clock },
    { href: "/dictionary", label: t.nav.dictionary,   icon: BookOpen },
  ];

  return (
    <div className="flex h-[100dvh] w-full bg-background text-foreground overflow-hidden">
      <UserSync />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r bg-card border-border/50">
        <div className="h-16 flex items-center px-6 border-b border-border/50">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-lg text-primary tracking-tight">
            <Aperture className="w-5 h-5" />
            <span>CareChronicle</span>
          </Link>
        </div>
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border/50">
          <div className="px-4 py-3 space-y-1">
            <Link
              href="/settings"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${
                location === "/settings"
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Settings className="w-5 h-5" />
              {t.nav.settings}
            </Link>
            <LanguagePicker />
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="flex items-center gap-3 px-3 py-2.5 w-full rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              <span>{theme === "dark" ? t.theme.light : t.theme.dark}</span>
            </button>
          </div>
          <div className="px-2 pb-3 border-t border-border/40 pt-2">
            <UserSection />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden h-14 flex items-center justify-between px-4 border-b bg-card border-border/50 shrink-0">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-primary">
            <Aperture className="w-5 h-5" />
            <span>CareChronicle</span>
          </Link>
          <div className="flex items-center gap-1">
            <MobileLangPicker />
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 rounded-md text-muted-foreground hover:bg-secondary transition-colors"
            >
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-hidden relative">
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden h-16 border-t bg-card border-border/50 flex items-center justify-around px-2 shrink-0 pb-safe">
          {[...navItems, { href: "/settings", label: t.nav.settings, icon: Settings }].map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function MobileLangPicker() {
  const { lang, setLang } = useI18n();
  const current = LANGUAGES.find(l => l.code === lang)!;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="p-2 rounded-md text-muted-foreground hover:bg-secondary transition-colors text-base leading-none"
      >
        {current.flag}
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-1 w-44 bg-popover border border-border/60 rounded-lg shadow-xl overflow-hidden z-50">
          {LANGUAGES.map(l => (
            <button
              key={l.code}
              onClick={() => { setLang(l.code as Lang); setOpen(false); }}
              className={`flex items-center gap-3 w-full px-3 py-2.5 text-sm transition-colors text-left
                ${lang === l.code
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
            >
              <span>{l.flag}</span>
              <span>{l.native}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
