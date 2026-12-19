import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { Button } from "@/components/ui/button";
import { Check, Sparkles, Crown, HeartHandshake, BriefcaseBusiness, GraduationCap, Building2, Stethoscope, Users, BadgeCheck, Star } from "lucide-react";
import { RazorpayCheckoutModal, type TierKey } from "@/components/site/RazorpayCheckoutModal";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { usePremium } from "@/hooks/use-premium";
import { GLOBAL_COUNTRIES, formatGlobalCurrency } from "@/lib/global-markets";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Affordable Plans & Subscriptions — HumanLink" },
      { name: "description", content: "Affordable subscriptions for individuals, creators, professionals, businesses, NGOs and institutions. Asking for help and volunteering stay free." },
      { property: "og:title", content: "Affordable HumanLink Plans" },
      { property: "og:description", content: "Simple, transparent plans for people and organisations growing their impact." },
      { property: "og:url", content: "https://www.humanlink.in/pricing" },
    ],
    links: [{ rel: "canonical", href: "https://www.humanlink.in/pricing" }],
  }),
  component: Pricing,
});

type Plan = {
  key: TierKey;
  name: string;
  price: number;
  audience: string;
  tagline: string;
  perks: string[];
  icon: typeof Users;
  accent: "neutral" | "gold" | "green" | "blue";
};

const PLANS: Plan[] = [
  { key: "plus", name: "Individual Plus", price: 39, audience: "Individuals", tagline: "A little more visibility for your profile", perks: ["Enhanced profile", "Priority discovery", "Plus badge"], icon: Users, accent: "neutral" },
  { key: "creator", name: "Creator", price: 99, audience: "Creators & community voices", tagline: "Build your audience and share your work", perks: ["Creator profile tools", "Content insights", "Featured profile eligibility"], icon: Star, accent: "gold" },
  { key: "volunteer", name: "Volunteer Plus", price: 69, audience: "Volunteers", tagline: "Tools for people who give their time", perks: ["Volunteer skill profile", "Opportunity matching", "Activity insights"], icon: HeartHandshake, accent: "green" },
  { key: "professional", name: "Professional", price: 149, audience: "Independent professionals", tagline: "Get discovered for your skills and services", perks: ["Professional profile", "Service listing", "Priority discovery"], icon: BadgeCheck, accent: "blue" },
  { key: "pro", name: "HumanLink Pro", price: 599, audience: "Individuals & professionals", tagline: "Premium presence and commercial publishing", perks: ["Gold Pro badge", "Commercial post publishing", "Priority visibility", "Profile and content insights"], icon: Crown, accent: "gold" },
  { key: "ngo", name: "NGO Partner", price: 299, audience: "NGOs & charities", tagline: "Coordinate your community impact", perks: ["NGO verification workflow", "Campaign tools", "Volunteer management"], icon: HeartHandshake, accent: "green" },
  { key: "business", name: "Business Starter", price: 299, audience: "Small businesses", tagline: "Get your local business online", perks: ["Business profile", "Offers and listings", "Basic performance insights"], icon: BriefcaseBusiness, accent: "gold" },
  { key: "business_growth", name: "Business Growth", price: 599, audience: "Growing businesses", tagline: "Reach more relevant local customers", perks: ["Everything in Starter", "Promotion campaign tools", "Audience and click insights"], icon: BriefcaseBusiness, accent: "gold" },
  { key: "business_pro", name: "Business Pro", price: 999, audience: "Established businesses", tagline: "Advanced visibility and campaign operations", perks: ["Everything in Growth", "Multiple campaigns", "Advanced performance reports"], icon: Building2, accent: "gold" },
  { key: "education", name: "Education Partner", price: 299, audience: "Schools & colleges", tagline: "Connect learners with opportunities", perks: ["Student volunteering", "Community campaigns", "Impact insights"], icon: GraduationCap, accent: "blue" },
  { key: "healthcare", name: "Healthcare Partner", price: 699, audience: "Clinics & healthcare organisations", tagline: "Build trusted community outreach", perks: ["Organisation profile", "Community campaigns", "Outreach insights"], icon: Stethoscope, accent: "blue" },
  { key: "csr", name: "CSR Partner", price: 1499, audience: "Corporate & institutional teams", tagline: "Coordinate employee volunteering and impact", perks: ["CSR campaigns", "Employee volunteering", "Impact dashboard"], icon: Building2, accent: "gold" },
  { key: "recruiter", name: "Talent Search", price: 3000, audience: "Employers, HR teams & recruiters", tagline: "Find candidates and manage hiring from HumanLink", perks: ["Search opt-in candidate profiles", "Publish job openings", "Review candidate applications", "Filter by skills, experience and location"], icon: BriefcaseBusiness, accent: "blue" },
];

function Pricing() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tier, godMode } = usePremium();
  const [openTier, setOpenTier] = useState<TierKey | null>(null);
  const [audience, setAudience] = useState<"all" | "individuals" | "organisations">("all");
  const [selectedCountry, setSelectedCountry] = useState("IN");
  const indiaMarket = selectedCountry === "IN";
  const individualKeys: TierKey[] = ["plus", "creator", "volunteer", "professional", "pro"];
  const visiblePlans = PLANS.filter((plan) => audience === "all" || (audience === "individuals" ? individualKeys.includes(plan.key) : !individualKeys.includes(plan.key)));
  const choose = (selected: TierKey) => {
    if (!indiaMarket) return;
    if (!user) { navigate({ to: "/auth" }); return; }
    setOpenTier(selected);
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="mx-auto max-w-7xl px-6 py-14 md:py-20">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Fair pricing. Real community impact.
          </div>
          <h1 className="mt-4 text-4xl font-bold md:text-6xl">Grow with HumanLink. Keep helping free.</h1>
          <p className="mx-auto mt-4 max-w-3xl text-muted-foreground">
            Affordable monthly subscriptions for individuals, creators, professionals, businesses and organisations. Core help requests, offers, volunteering and community participation are always free.
          </p>
        </div>

        <div className="mt-9 rounded-3xl border border-primary/20 bg-primary/5 p-6 text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background px-3 py-1 text-xs font-semibold text-primary">
            <HeartHandshake className="h-3.5 w-3.5" /> Community plan · Free forever
          </div>
          <div className="text-lg font-semibold">₹0 / month</div>
          <p className="mt-1 text-sm text-muted-foreground">Ask for help, offer help, volunteer, join groups, message and use core HUMI assistance without paying.</p>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Plans for every stage</h2>
            <p className="mt-1 text-sm text-muted-foreground">{indiaMarket ? "Transparent monthly pricing in INR for the India launch." : "International subscriptions are not active in this market yet. No international payment can be collected."} Cancel recurring subscriptions from your account.</p>
          </div>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">Your market
            <select value={selectedCountry} onChange={(e) => setSelectedCountry(e.target.value)} className="min-w-56 rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground">
              {GLOBAL_COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name} · {country.currency}</option>)}
            </select>
          </label>
          {user && <div className="rounded-2xl border bg-card px-4 py-3 text-sm"><span className="text-muted-foreground">Current plan:</span> <span className="font-semibold capitalize">{godMode ? "Admin" : tier ?? "free"}</span></div>}
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Choose pricing audience">
          {([
            ["all", "All plans"],
            ["individuals", "Individuals"],
            ["organisations", "Organisations & businesses"],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={audience === key}
              onClick={() => setAudience(key)}
              className={cn("rounded-full px-4 py-2 text-sm font-medium transition-colors border", audience === key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Choose a category to see only the plans relevant to you. Start free and upgrade when you need additional tools.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visiblePlans.map((plan) => {
            const Icon = plan.icon;
            const accent = plan.accent === "gold" ? "border-primary/50 bg-primary/5" : plan.accent === "green" ? "border-emerald-500/40 bg-emerald-500/5" : plan.accent === "blue" ? "border-blue-500/30 bg-blue-500/5" : "border-border bg-card";
            return (
              <div key={plan.key} className={cn("rounded-3xl border p-6 flex flex-col", accent)}>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">{plan.audience}</div>
                <div className="mt-2 flex items-center gap-2 font-semibold"><Icon className="h-5 w-5 text-primary" />{plan.name}</div>
                <div className="mt-3 text-4xl font-bold">{indiaMarket ? formatGlobalCurrency(plan.price * 100, "INR", "en-IN") : "Coming soon"}{indiaMarket && <span className="text-sm font-medium text-muted-foreground">/mo</span>}</div>
                <p className="mt-2 min-h-10 text-xs text-muted-foreground">{plan.tagline}</p>
                <ul className="mt-5 space-y-2 text-sm flex-1">{plan.perks.map((perk) => <li key={perk} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-primary" />{perk}</li>)}</ul>
                <Button onClick={() => choose(plan.key)} className="mt-6 w-full" disabled={!indiaMarket || (user && tier === plan.key)}>{!indiaMarket ? "Not available in this market yet" : user && tier === plan.key ? "Your current plan" : "Choose plan · " + formatGlobalCurrency(plan.price * 100, "INR", "en-IN") + "/mo"}</Button>
              </div>
            );
          })}
        </div>

        <div className="mx-auto mt-12 max-w-5xl rounded-3xl border bg-card p-6 md:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold"><Crown className="h-4 w-4 text-primary" /> HumanLink promises</div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-muted/60 p-4"><div className="font-semibold">Help is never paywalled</div><div className="mt-1 text-xs text-muted-foreground">People can seek help, offer help, volunteer and join communities on the free plan.</div></div>
            <div className="rounded-2xl bg-muted/60 p-4"><div className="font-semibold">Promotions are separate</div><div className="mt-1 text-xs text-muted-foreground">Campaign spend is opt-in, budget-capped and never silently added to a subscription.</div></div>
            <div className="rounded-2xl bg-muted/60 p-4"><div className="font-semibold">Clear subscription controls</div><div className="mt-1 text-xs text-muted-foreground">See your plan, billing status and cancellation options in your account.</div></div>
          </div>
          <p className="mt-5 text-xs text-muted-foreground">Prices shown are India launch prices. International currencies, taxes and payment methods will be displayed only after the relevant country payment setup is enabled.</p>
        </div>
      </section>
      <Footer />
      <RazorpayCheckoutModal open={!!openTier} defaultTier={openTier ?? "plus"} onOpenChange={(v) => !v && setOpenTier(null)} />
    </div>
  );
}
