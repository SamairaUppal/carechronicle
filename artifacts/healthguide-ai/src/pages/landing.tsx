import { Link } from "wouter";
import { Aperture, MessageSquare, FileText, Clock, Pill, BookOpen, Globe } from "lucide-react";
import { AUTH, type FeatureKey } from "@/lib/ui-strings";

const features: { icon: React.ComponentType<{ className?: string }>; key: FeatureKey }[] = [
  { icon: MessageSquare, key: "chat" },
  { icon: FileText, key: "reports" },
  { icon: Clock, key: "timeline" },
  { icon: Pill, key: "medicines" },
  { icon: BookOpen, key: "dictionary" },
  { icon: Globe, key: "multilingual" },
];

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground overflow-auto">
      {/* Nav */}
      <header className="flex items-center justify-between px-6 md:px-12 h-16 border-b border-border/30">
        <div className="flex items-center gap-2 font-bold text-lg text-primary">
          <Aperture className="w-5 h-5" />
          <span>CareChronicle</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/sign-in"
            className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {AUTH.signIn}
          </Link>
          <Link
            href="/sign-up"
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-full font-semibold hover:bg-primary/90 transition-colors"
          >
            {AUTH.getStarted}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="flex flex-col items-center text-center px-6 pt-20 pb-16">
        <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-8 shadow-lg ring-1 ring-primary/20">
          <Aperture className="w-10 h-10" />
        </div>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground max-w-2xl leading-tight mb-6 whitespace-pre-line">
          {AUTH.welcomeTitle}
        </h1>
        <p className="text-lg text-muted-foreground max-w-xl mb-10 leading-relaxed">
          {AUTH.welcomeSubtitle}
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link
            href="/sign-up"
            className="px-8 py-3.5 bg-primary text-primary-foreground rounded-full font-semibold text-base hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
          >
            {AUTH.getStarted}
          </Link>
          <Link
            href="/sign-in"
            className="px-8 py-3.5 border border-border/60 rounded-full font-medium text-base text-muted-foreground hover:text-foreground hover:border-border transition-colors"
          >
            {AUTH.signIn}
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 md:px-12 pb-24 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map(({ icon: Icon, key }) => (
            <div
              key={key}
              className="p-6 rounded-2xl bg-card border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">{AUTH.features[key].title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{AUTH.features[key].desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-muted-foreground mb-6">Ready to take control of your health?</p>
          <Link
            href="/sign-up"
            className="inline-block px-8 py-3.5 bg-primary text-primary-foreground rounded-full font-semibold hover:bg-primary/90 transition-all"
          >
            {AUTH.getStarted} — It's free
          </Link>
        </div>
      </section>
    </div>
  );
}
