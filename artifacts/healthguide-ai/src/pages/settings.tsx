import { useState, useEffect } from "react";
import { useUser } from "@clerk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/components/theme-provider";
import { useI18n, LANGUAGES, type Lang } from "@/lib/i18n";
import { SETTINGS_STRINGS } from "@/lib/ui-strings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, Moon, Sun, User, Palette, AlertTriangle } from "lucide-react";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-6 py-4 border-b border-border/40">
        <Icon className="w-4 h-4 text-primary" />
        <h2 className="font-semibold text-foreground">{title}</h2>
      </div>
      <div className="px-6 py-5 space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const { user } = useUser();
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const { lang, setLang } = useI18n();

  // DB-backed display name
  const { data: dbUser } = useQuery<{ name?: string | null }>({
    queryKey: ["users/me"],
    queryFn: () => fetch(`${base}/api/users/me`).then(r => r.json()),
  });
  const [displayName, setDisplayName] = useState("");
  const [nameReady, setNameReady] = useState(false);
  useEffect(() => {
    if (dbUser && !nameReady) {
      setDisplayName(dbUser.name ?? "");
      setNameReady(true);
    }
  }, [dbUser, nameReady]);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState("");

  // Email change flow
  const [newEmail, setNewEmail] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "sending" | "verify" | "done">("idle");
  const [verifyCode, setVerifyCode] = useState("");
  const [emailError, setEmailError] = useState("");
  const [pendingEmailObj, setPendingEmailObj] = useState<any>(null);

  // Preferences
  const [prefLang, setPrefLang] = useState<Lang>(lang);
  const [prefTheme, setPrefTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark"
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState(false);

  const email = user?.primaryEmailAddress?.emailAddress ?? "—";

  const saveName = async () => {
    if (!displayName.trim()) return;
    setNameSaving(true);
    setNameError("");
    setNameSaved(false);
    try {
      const res = await fetch(`${base}/api/users/name`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      qc.invalidateQueries({ queryKey: ["users/me"] });
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2500);
    } catch {
      setNameError("Failed to update name. Please try again.");
    } finally {
      setNameSaving(false);
    }
  };

  const sendEmailCode = async () => {
    if (!user || !newEmail.trim()) return;
    setEmailStep("sending");
    setEmailError("");
    try {
      const emailObj = await user.createEmailAddress({ email: newEmail.trim() });
      await emailObj.prepareVerification({ strategy: "email_code" });
      setPendingEmailObj(emailObj);
      setEmailStep("verify");
    } catch (e: any) {
      setEmailError(e?.errors?.[0]?.message ?? "Failed to send code.");
      setEmailStep("idle");
    }
  };

  const verifyEmail = async () => {
    if (!pendingEmailObj) return;
    setEmailError("");
    try {
      await pendingEmailObj.attemptVerification({ code: verifyCode });
      await pendingEmailObj.makeDefaultSecondFactor();
      await user!.update({ primaryEmailAddressId: pendingEmailObj.id });
      setEmailStep("done");
      setNewEmail("");
      setVerifyCode("");
      setPendingEmailObj(null);
    } catch (e: any) {
      setEmailError(e?.errors?.[0]?.message ?? "Invalid code. Please try again.");
    }
  };

  const savePreferences = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await fetch(`${base}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage: prefLang, theme: prefTheme }),
      });
      setLang(prefLang);
      setTheme(prefTheme);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full px-4 md:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{SETTINGS_STRINGS.title}</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your account and preferences.</p>
        </div>

        {/* Account */}
        <Section title={SETTINGS_STRINGS.account} icon={User}>
          <Field label="Display name">
            <div className="flex gap-2">
              <Input
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="bg-secondary/20"
              />
              <Button
                onClick={saveName}
                disabled={nameSaving || !displayName.trim()}
                size="sm"
                className="rounded-full shrink-0"
              >
                {nameSaving ? "Saving…" : nameSaved ? (
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />Saved!</span>
                ) : "Save"}
              </Button>
            </div>
            {nameError && <p className="text-sm text-destructive mt-1">{nameError}</p>}
          </Field>

          <Field label={SETTINGS_STRINGS.email}>
            <div className="px-3 py-2.5 bg-secondary/30 rounded-lg text-foreground text-sm border border-border/50">
              {email}
            </div>
          </Field>

          {emailStep === "done" ? (
            <p className="text-sm text-emerald-500 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Email updated successfully!
            </p>
          ) : emailStep === "verify" ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                A verification code was sent to <strong>{newEmail}</strong>. Enter it below:
              </p>
              <div className="flex gap-2">
                <Input
                  value={verifyCode}
                  onChange={e => setVerifyCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="bg-secondary/20 w-36"
                />
                <Button onClick={verifyEmail} size="sm" className="rounded-full">Verify</Button>
                <Button variant="ghost" size="sm"
                  onClick={() => { setEmailStep("idle"); setPendingEmailObj(null); setVerifyCode(""); }}>
                  Cancel
                </Button>
              </div>
              {emailError && <p className="text-sm text-destructive">{emailError}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <Field label="New email address">
                <div className="flex gap-2">
                  <Input
                    value={newEmail}
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="new@email.com"
                    type="email"
                    className="bg-secondary/20"
                  />
                  <Button
                    onClick={sendEmailCode}
                    disabled={!newEmail.trim() || emailStep === "sending"}
                    size="sm"
                    className="rounded-full shrink-0"
                  >
                    {emailStep === "sending" ? "Sending…" : "Send Code"}
                  </Button>
                </div>
              </Field>
              {emailError && <p className="text-sm text-destructive">{emailError}</p>}
            </div>
          )}
        </Section>

        {/* Preferences */}
        <Section title={SETTINGS_STRINGS.preferences} icon={Palette}>
          <Field label={SETTINGS_STRINGS.language}>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.map(l => (
                <button
                  key={l.code}
                  onClick={() => setPrefLang(l.code as Lang)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                    prefLang === l.code
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border/50 bg-secondary/20 text-muted-foreground hover:bg-secondary/40"
                  }`}
                >
                  <span className="text-base">{l.flag}</span>
                  <span className="font-medium">{l.native}</span>
                </button>
              ))}
            </div>
          </Field>

          <Field label={SETTINGS_STRINGS.theme}>
            <div className="flex gap-2">
              {(["light", "dark"] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setPrefTheme(t)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    prefTheme === t
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border/50 bg-secondary/20 text-muted-foreground hover:bg-secondary/40"
                  }`}
                >
                  {t === "light" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {t === "light" ? SETTINGS_STRINGS.themeLight : SETTINGS_STRINGS.themeDark}
                </button>
              ))}
            </div>
          </Field>

          <div className="pt-2">
            <Button onClick={savePreferences} disabled={saving} className="rounded-full px-6">
              {saving ? "Saving…" : saved ? (
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />{SETTINGS_STRINGS.saved}
                </span>
              ) : SETTINGS_STRINGS.save}
            </Button>
          </div>
        </Section>

        {/* Danger Zone */}
        <Section title={SETTINGS_STRINGS.dangerZone} icon={AlertTriangle}>
          <p className="text-sm text-muted-foreground">Permanently delete your account and all your data.</p>
          <Button
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/10"
            onClick={() => setDeleteMsg(true)}
          >
            {SETTINGS_STRINGS.deleteAccount}
          </Button>
          {deleteMsg && (
            <p className="text-sm text-muted-foreground bg-secondary/30 border border-border/50 rounded-lg px-4 py-3">
              {SETTINGS_STRINGS.deleteComingSoon}
            </p>
          )}
        </Section>
      </div>
    </div>
  );
}
