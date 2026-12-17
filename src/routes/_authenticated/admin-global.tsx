import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Globe2, RefreshCw, ShieldCheck, Wallet, Users, CreditCard, Settings2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { GLOBAL_COUNTRIES, formatGlobalCurrency } from "@/lib/global-markets";

export const Route = createFileRoute("/_authenticated/admin-global")({
  component: GlobalOperationsPage,
});

type ReviewStatus = "pending" | "in_review" | "approved" | "blocked";
type PriceStatus = "draft" | "review" | "approved" | "live" | "blocked";
type Market = {
  country_code: string; country_name: string; default_currency: string; default_locale: string;
  phone_dial_code: string; subscriptions_enabled: boolean; partner_payouts_enabled: boolean;
  organisation_verification_enabled: boolean; legal_review_status: ReviewStatus;
  payment_provider_status: ReviewStatus; payout_provider_status: ReviewStatus;
  privacy_review_status: ReviewStatus; payment_provider: string; payout_provider: string; checkout_integration_ready: boolean; payout_integration_ready: boolean; supported_languages: string[];
  launch_notes: string | null;
};
type Revenue = { country_code: string; currency: string; paid_payments: number; gross_amount_minor: number; last_payment_at: string | null };
type SubscriptionMetric = { country_code: string; active_subscriptions: number };
type CommissionMetric = { currency: string; status: string; commission_count: number; amount_minor: number };
type Price = { country_code: string; plan_key: string; plan_name: string; currency: string; amount_minor: number | null; billing_interval: string; tax_inclusive: boolean | null; status: PriceStatus; provider_plan_reference: string | null };
type Overview = { markets: Market[]; revenue: Revenue[]; subscriptions: SubscriptionMetric[]; commissions: CommissionMetric[]; prices: Price[] };

const PLAN_OPTIONS = [
  ["plus", "Individual Plus"], ["creator", "Creator"], ["volunteer", "Volunteer Plus"],
  ["professional", "Professional"], ["pro", "HumanLink Pro"], ["ngo", "NGO Partner"],
  ["business", "Business Starter"], ["business_growth", "Business Growth"],
  ["business_pro", "Business Pro"], ["healthcare", "Healthcare Partner"],
  ["education", "Education Partner"], ["csr", "CSR Partner"],
] as const;
const REVIEW_OPTIONS: ReviewStatus[] = ["pending", "in_review", "approved", "blocked"];

function GlobalOperationsPage() {
  const { isAdmin, loading } = useIsAdmin();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState("IN");
  const [planKey, setPlanKey] = useState<(typeof PLAN_OPTIONS)[number][0]>("pro");
  const [amount, setAmount] = useState("");
  const [interval, setInterval] = useState("month");
  const [priceStatus, setPriceStatus] = useState<PriceStatus>("draft");
  const [providerReference, setProviderReference] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  const load = async () => {
    setBusy(true);
    const { data, error } = await (supabase as any).rpc("admin_humanlink_global_overview");
    setBusy(false);
    if (error) { toast.error(error.message || "Could not load global operations."); return; }
    setOverview(data as Overview);
  };

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin]);

  const totalPaid = useMemo(() => (overview?.revenue ?? []).reduce((n, r) => n + Number(r.paid_payments), 0), [overview]);
  const activeSubscriptions = useMemo(() => (overview?.subscriptions ?? []).reduce((n, r) => n + Number(r.active_subscriptions), 0), [overview]);

  const saveMarket = async (market: Market) => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_update_humanlink_global_market", {
      _country_code: market.country_code,
      _subscriptions_enabled: market.subscriptions_enabled,
      _partner_payouts_enabled: market.partner_payouts_enabled,
      _organisation_verification_enabled: market.organisation_verification_enabled,
      _legal_review_status: market.legal_review_status,
      _payment_provider_status: market.payment_provider_status,
      _payout_provider_status: market.payout_provider_status,
      _privacy_review_status: market.privacy_review_status,
      _payment_provider: market.payment_provider,
      _payout_provider: market.payout_provider,
      _supported_languages: market.supported_languages,
      _launch_notes: market.launch_notes ?? "",
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`${market.country_name} settings saved`);
    await load();
  };

  const savePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return toast.error("Enter a valid monthly or annual price.");
    if (priceStatus === "live" && (!providerReference.trim() || !evidenceUrl.startsWith("https://"))) {
      return toast.error("A provider plan reference and HTTPS evidence URL are required for live pricing.");
    }
    const country = overview?.markets.find((m) => m.country_code === selectedCountry);
    const plan = PLAN_OPTIONS.find(([key]) => key === planKey);
    if (!country || !plan) return;
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_upsert_humanlink_market_plan_price", {
      _country_code: selectedCountry,
      _plan_key: planKey,
      _plan_name: plan[1],
      _amount_minor: Math.round(value * 100),
      _billing_interval: interval,
      _tax_inclusive: null,
      _status: priceStatus,
      _provider_plan_reference: providerReference.trim() || null,
      _evidence_url: evidenceUrl.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Market price saved");
    setAmount(""); setProviderReference(""); setEvidenceUrl("");
    await load();
  };

  if (loading) return <Skeleton className="h-48 w-full" />;
  if (!isAdmin) return <div className="mx-auto mt-12 max-w-lg rounded-3xl border bg-card p-10 text-center"><ShieldCheck className="mx-auto h-10 w-10 text-destructive" /><h1 className="mt-4 text-2xl font-bold">Admin access required</h1><p className="mt-2 text-sm text-muted-foreground">Global operations and revenue data are restricted to HumanLink administrators.</p><Link to="/dashboard"><Button className="mt-5">Back to dashboard</Button></Link></div>;

  const updateMarket = (code: string, patch: Partial<Market>) => setOverview((old) => old ? ({ ...old, markets: old.markets.map((m) => m.country_code === code ? { ...m, ...patch } : m) }) : old);

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin-metrics" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Admin metrics</Link>
          <div className="flex items-center gap-2"><Globe2 className="h-6 w-6 text-primary" /><h1 className="text-3xl font-bold">HumanLink Global Operations</h1></div>
          <p className="mt-1 text-sm text-muted-foreground">Country readiness, subscription revenue, partner liabilities and localized pricing controls.</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={busy}><RefreshCw className={`mr-2 h-4 w-4 ${busy ? "animate-spin" : ""}`} />Refresh</Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric icon={Globe2} label="Configured markets" value={overview?.markets.length ?? 0} />
        <Metric icon={CreditCard} label="Paid transactions" value={totalPaid} />
        <Metric icon={Users} label="Active subscriptions" value={activeSubscriptions} />
      </div>

      <section className="rounded-3xl border bg-card p-5">
        <div className="mb-4 flex items-center gap-2"><Settings2 className="h-5 w-5 text-primary" /><h2 className="text-xl font-semibold">Market activation and compliance gates</h2></div>
        <p className="mb-4 text-sm text-muted-foreground">A non-India market cannot activate checkout, partner payouts or organisation verification until the relevant legal, privacy and provider reviews are approved. Add a review note and HTTPS evidence link before recording an approval.</p>
        <div className="grid gap-4 xl:grid-cols-2">
          {(overview?.markets ?? []).map((m) => (
            <article key={m.country_code} className="rounded-2xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="font-semibold">{m.country_name} <span className="text-xs text-muted-foreground">({m.country_code})</span></h3><p className="text-xs text-muted-foreground">{m.default_currency} · {m.default_locale} · {m.phone_dial_code}</p></div>
                <Badge variant={m.country_code === "IN" ? "default" : "secondary"}>{m.country_code === "IN" ? "Existing market" : "International market"}</Badge>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Toggle label="Subscriptions" checked={m.subscriptions_enabled} disabled={m.country_code !== "IN" && !m.checkout_integration_ready} onChange={(v) => updateMarket(m.country_code,{subscriptions_enabled:v})} />
                <Toggle label="Partner payouts" checked={m.partner_payouts_enabled} disabled={m.country_code !== "IN" && !m.payout_integration_ready} onChange={(v) => updateMarket(m.country_code,{partner_payouts_enabled:v})} />
                <Toggle label="Organisation verification" checked={m.organisation_verification_enabled} onChange={(v) => updateMarket(m.country_code,{organisation_verification_enabled:v})} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge variant="outline">Checkout integration: {m.checkout_integration_ready ? "ready" : "not connected"}</Badge><Badge variant="outline">Payout workflow: {m.payout_integration_ready ? "ready" : "not connected"}</Badge></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <StatusSelect label="Legal review" value={m.legal_review_status} onChange={(v) => updateMarket(m.country_code,{legal_review_status:v})} />
                <StatusSelect label="Privacy review" value={m.privacy_review_status} onChange={(v) => updateMarket(m.country_code,{privacy_review_status:v})} />
                <StatusSelect label="Payment provider" value={m.payment_provider_status} onChange={(v) => updateMarket(m.country_code,{payment_provider_status:v})} />
                <StatusSelect label="Payout provider" value={m.payout_provider_status} onChange={(v) => updateMarket(m.country_code,{payout_provider_status:v})} />
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="text-xs text-muted-foreground">Payment provider name<input className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground" value={m.payment_provider ?? ""} onChange={(e) => updateMarket(m.country_code,{payment_provider:e.target.value})} placeholder="Not configured" /></label>
                <label className="text-xs text-muted-foreground">Payout provider name<input className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground" value={m.payout_provider ?? ""} onChange={(e) => updateMarket(m.country_code,{payout_provider:e.target.value})} placeholder="Not configured" /></label>
                <label className="text-xs text-muted-foreground">Languages (comma-separated)<input className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground" value={(m.supported_languages ?? ["en"]).join(", ")} onChange={(e) => updateMarket(m.country_code,{supported_languages:e.target.value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean)})} placeholder="en, hi, te" /></label>
              </div>
              <label className="mt-3 block text-xs text-muted-foreground">Review notes and evidence URL<textarea className="mt-1 min-h-20 w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground" value={m.launch_notes ?? ""} onChange={(e) => updateMarket(m.country_code,{launch_notes:e.target.value})} placeholder="Record the reviewer, date, decision and official HTTPS evidence link." /></label>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1 text-xs"><Badge variant="outline">Legal: {m.legal_review_status}</Badge><Badge variant="outline">Privacy: {m.privacy_review_status}</Badge><Badge variant="outline">Payments: {m.payment_provider_status}</Badge></div>
                <Button size="sm" onClick={() => void saveMarket(m)} disabled={busy}>Save market</Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-5">
        <div className="mb-4 flex items-center gap-2"><Wallet className="h-5 w-5 text-primary" /><h2 className="text-xl font-semibold">Revenue by country and currency</h2></div>
        <p className="mb-4 text-xs text-muted-foreground">Paid payment records only. Values are gross captured amounts in each payment currency's minor units; no FX conversion or donation revenue is included.</p>
        {(overview?.revenue ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No paid transactions recorded yet.</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Country</th><th className="p-2">Currency</th><th className="p-2 text-right">Paid transactions</th><th className="p-2 text-right">Gross revenue</th></tr></thead><tbody>{overview!.revenue.map((r) => { const c = GLOBAL_COUNTRIES.find((x) => x.code === r.country_code); return <tr key={r.country_code + r.currency} className="border-b last:border-0"><td className="p-2">{c?.name ?? r.country_code}</td><td className="p-2">{r.currency}</td><td className="p-2 text-right tabular-nums">{Number(r.paid_payments).toLocaleString()}</td><td className="p-2 text-right font-semibold tabular-nums">{formatGlobalCurrency(Number(r.gross_amount_minor),r.currency,c?.locale)}</td></tr>;})}</tbody></table></div>}
        <div className="mt-5"><h3 className="mb-2 font-semibold">Active subscriptions by country</h3>{(overview?.subscriptions ?? []).length ? <div className="flex flex-wrap gap-2">{overview!.subscriptions.map((s) => <Badge key={s.country_code} variant="secondary">{s.country_code}: {s.active_subscriptions}</Badge>)}</div> : <p className="text-sm text-muted-foreground">No active subscriptions.</p>}</div>
      </section>

      <section className="rounded-3xl border bg-card p-5">
        <div className="mb-4 flex items-center gap-2"><Wallet className="h-5 w-5 text-primary" /><h2 className="text-xl font-semibold">Partner commission liabilities</h2></div>
        <p className="mb-3 text-xs text-muted-foreground">Unpaid commissions only. Existing partner payout accounting is INR/paise and manual approval; this dashboard does not initiate transfers.</p>
        {(overview?.commissions ?? []).length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{overview!.commissions.map((c) => <div key={c.currency+c.status} className="rounded-xl border p-3"><div className="text-xs uppercase text-muted-foreground">{c.status} · {c.commission_count} records</div><div className="mt-1 text-lg font-bold">{formatGlobalCurrency(Number(c.amount_minor),c.currency,"en-IN")}</div></div>)}</div> : <p className="text-sm text-muted-foreground">No unpaid partner commissions.</p>}
      </section>

      <section className="rounded-3xl border bg-card p-5">
        <h2 className="text-xl font-semibold">Localized subscription price catalogue</h2>
        <p className="mt-1 text-sm text-muted-foreground">Enter the local amount in major currency units. The database stores minor units. A price can become live only after market approvals and a provider plan reference are present.</p>
        <form onSubmit={savePrice} className="mt-4 grid gap-3 md:grid-cols-3">
          <Field label="Country"><select className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={selectedCountry} onChange={(e) => setSelectedCountry(e.target.value)}>{(overview?.markets ?? []).map((m) => <option key={m.country_code} value={m.country_code}>{m.country_name} · {m.default_currency}</option>)}</select></Field>
          <Field label="Plan"><select className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={planKey} onChange={(e) => setPlanKey(e.target.value as typeof planKey)}>{PLAN_OPTIONS.map(([k,n]) => <option key={k} value={k}>{n}</option>)}</select></Field>
          <Field label="Price (major units)"><input className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 599.00" required /></Field>
          <Field label="Billing interval"><select className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={interval} onChange={(e) => setInterval(e.target.value)}><option value="month">Monthly</option><option value="year">Yearly</option></select></Field>
          <Field label="Catalogue status"><select className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={priceStatus} onChange={(e) => setPriceStatus(e.target.value as PriceStatus)}>{(["draft","review","approved","live","blocked"] as PriceStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
          <Field label="Provider plan reference"><input className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={providerReference} onChange={(e) => setProviderReference(e.target.value)} placeholder="Provider plan ID (required for live)" /></Field>
          <Field label="Evidence URL"><input className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground md:col-span-2" type="url" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://..." /></Field>
          <div className="md:col-span-3"><Button type="submit" disabled={busy}>Save localized price</Button></div>
        </form>
        <div className="mt-5 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Market</th><th className="p-2">Plan</th><th className="p-2">Price</th><th className="p-2">Status</th></tr></thead><tbody>{(overview?.prices ?? []).map((p) => { const c = GLOBAL_COUNTRIES.find((x) => x.code === p.country_code); return <tr key={p.country_code+p.plan_key} className="border-b last:border-0"><td className="p-2">{p.country_code}</td><td className="p-2">{p.plan_name}</td><td className="p-2">{p.amount_minor == null ? "Not priced" : formatGlobalCurrency(Number(p.amount_minor),p.currency,c?.locale)} / {p.billing_interval}</td><td className="p-2"><Badge variant={p.status === "live" ? "default" : "secondary"}>{p.status}</Badge></td></tr>;})}</tbody></table></div>
      </section>
      <p className="text-xs text-muted-foreground">HumanLink earns from subscriptions, business services, promotions and partner referrals. This dashboard intentionally excludes donations. International checkout and payout switches remain off until the market gates are satisfied.</p>
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Globe2; label: string; value: number }) {
  return <div className="rounded-2xl border bg-card p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-4 w-4" />{label}</div><div className="mt-2 text-3xl font-bold tabular-nums">{value.toLocaleString()}</div></div>;
}
function Toggle({ label, checked, disabled = false, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${disabled ? "opacity-50" : ""}`}><input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-primary" />{label}</label>;
}
function StatusSelect({ label, value, onChange }: { label: string; value: ReviewStatus; onChange: (value: ReviewStatus) => void }) {
  return <label className="text-xs text-muted-foreground">{label}<select className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" value={value} onChange={(e) => onChange(e.target.value as ReviewStatus)}>{REVIEW_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></label>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs text-muted-foreground">{label}{children}</label>;
}
