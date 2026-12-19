import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Banknote, Copy, ExternalLink, Gift, Handshake, Link2, Loader2, RefreshCw, Users, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/partner")({ component: PartnerPage });

type Commission = { id: string; plan_name: string; gross_amount_paise: number; commission_amount_paise: number; status: string; available_at: string; created_at: string; paid_at: string | null };
type Payout = { id: string; amount_paise: number; status: string; partner_note: string | null; admin_note: string | null; payout_reference: string | null; requested_at: string; paid_at: string | null };
type GlobalCommission = { id: string; plan_name: string; gross_amount_minor: number; commission_amount_minor: number; currency: string; status: string; available_at: string; created_at: string; paid_at: string | null };
type Dashboard = {
  has_application: boolean;
  profile?: { status: string; referral_code: string | null; application_note: string | null; created_at: string; reviewed_at: string | null; payout_upi_id?: string | null };
  referral_count?: number;
  commission_totals?: { pending_paise: number; approved_paise: number; requested_paise: number; paid_paise: number };
  commissions?: Commission[];
  global_commissions?: GlobalCommission[];
  global_commission_totals?: { currency: string; status: string; commission_count: number; amount_minor: number }[];
  payout_requests?: Payout[];
};

const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format((paise || 0) / 100);

function PartnerPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [applicationNote, setApplicationNote] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [upiId, setUpiId] = useState("");
  const [savingUpi, setSavingUpi] = useState(false);
  const [applicationCode, setApplicationCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data, error }, { data: codeData }] = await Promise.all([
      (supabase as any).rpc("get_humanlink_partner_dashboard"),
      (supabase as any).rpc("get_my_humanlink_partner_code"),
    ]);
    if (error) toast.error(error.message);
    else {
      setDashboard(data as Dashboard);
      setUpiId((data as Dashboard)?.profile?.payout_upi_id ?? "");
      setApplicationCode(codeData ?? (data as Dashboard)?.profile?.referral_code ?? null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const apply = async () => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("register_humanlink_partner", { _application_note: applicationNote.trim() || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Application submitted. Your unique partner code is now reserved; referral tracking activates after approval.");
    await load();
  };

  const saveUpi = async () => {
    setSavingUpi(true);
    const { error } = await (supabase as any).rpc("save_humanlink_partner_upi", { _upi_id: upiId.trim() });
    setSavingUpi(false);
    if (error) { toast.error(error.message); return; }
    toast.success("UPI ID saved. HumanLink may verify the beneficiary before payout.");
    await load();
  };

  const requestPayout = async () => {
    setBusy(true);
    const { error, data } = await (supabase as any).rpc("request_humanlink_partner_payout", { _partner_note: payoutNote.trim() || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Payout request submitted for admin review.");
    setPayoutNote("");
    await load();
  };

  const referralUrl = dashboard?.profile?.referral_code
    ? `https://www.humanlink.in/auth?ref=${encodeURIComponent(dashboard.profile.referral_code)}`
    : "";
  const totals = dashboard?.commission_totals;
  const commissions = dashboard?.commissions ?? [];
  const globalCommissions = dashboard?.global_commissions ?? [];
  const payouts = dashboard?.payout_requests ?? [];
  const available = totals?.approved_paise ?? 0;
  const hasUpi = Boolean(dashboard?.profile?.payout_upi_id);

  const copyLink = async () => {
    if (!referralUrl) return;
    try { await navigator.clipboard.writeText(referralUrl); toast.success("Referral link copied"); }
    catch { toast.error("Could not copy the link. Please copy it manually."); }
  };

  const statusLabel = (status: string) => status === "active" ? "Approved partner" : status === "pending" ? "Application under review" : status === "rejected" ? "Application not approved" : "Partner access suspended";

  return <div className="mx-auto max-w-6xl space-y-6 pb-24">
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#12213d] via-[#174b70] to-[#0e8c80] p-6 text-white shadow-soft md:p-9">
      <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full bg-cyan-300/20 blur-3xl" />
      <div className="relative">
        <Badge className="mb-3 border-white/20 bg-white/10 text-white hover:bg-white/10">HumanLink Earn & Empower</Badge>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">Earn by connecting people with the right HumanLink services.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-white/80 md:text-base">Become an approved Sales Partner. Share your referral link, help suitable customers choose a plan and earn commission only when a real subscription payment is verified.</p>
        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-white/10 px-3 py-2">No joining fee</span>
          <span className="rounded-full bg-white/10 px-3 py-2">No inventory</span>
          <span className="rounded-full bg-white/10 px-3 py-2">No recruitment rewards</span>
          <span className="rounded-full bg-white/10 px-3 py-2">20% first-payment commission</span>
        </div>
      </div>
    </section>

    {loading ? <div className="flex items-center justify-center rounded-2xl border bg-card p-12"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your partner dashboard…</div> : !dashboard?.has_application ? (
      <section className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <div className="rounded-3xl border bg-card p-6 shadow-soft">
          <div className="flex items-center gap-3"><div className="rounded-2xl bg-primary/10 p-3 text-primary"><Handshake className="h-6 w-6" /></div><div><h2 className="text-xl font-semibold">Become a Sales Partner</h2><p className="text-sm text-muted-foreground">Apply once. No fee to join.</p></div></div>
          <p className="mt-5 text-sm leading-6 text-muted-foreground">We review applications before enabling referral links. Partners must explain plans honestly, respect customer choice and never promise guaranteed income or guaranteed help outcomes.</p>
          <label className="mb-2 mt-5 block text-sm font-medium">Why would you like to partner with HumanLink? (optional)</label>
          <Textarea value={applicationNote} onChange={(e) => setApplicationNote(e.target.value)} placeholder="Tell us about your community, network or relevant experience…" rows={4} maxLength={500} />
          <Button className="mt-4 rounded-xl" onClick={apply} disabled={busy}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeCheck className="mr-2 h-4 w-4" />} Submit partner application</Button>
        </div>
        <div className="rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-emerald-500/10 p-6">
          <h3 className="text-lg font-semibold">How earning works</h3>
          <ol className="mt-4 space-y-4 text-sm">
            {["Apply and complete the partner review.","After approval, share your unique referral link.","A new customer signs up through your link and purchases an eligible subscription.","HumanLink verifies the captured payment and records your 20% first-payment commission.","After a 7-day refund / dispute hold, an admin can approve it for payout."].map((step, i) => <li key={step} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span><span className="leading-6">{step}</span></li>)}
          </ol>
          <p className="mt-5 text-xs text-muted-foreground">Commission is not paid for recruiting other partners. Earnings are not guaranteed and depend on genuine paid customer subscriptions.</p>
        </div>
      </section>
    ) : (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <div><p className="text-xs uppercase tracking-wider text-muted-foreground">Partner status</p><p className="mt-1 font-semibold">{statusLabel(dashboard.profile?.status ?? "pending")}</p></div>
          <Badge variant={dashboard.profile?.status === "active" ? "default" : "secondary"}>{dashboard.profile?.status ?? "pending"}</Badge>
        </div>
        {dashboard.profile?.status === "active" && referralUrl ? (
          <>
            <section className="rounded-3xl border bg-card p-5 shadow-soft md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Your referral link</h2><p className="text-sm text-muted-foreground">Share with a suitable customer. Attribution is locked to the first valid referral.</p></div><Badge className="bg-emerald-600">Partner approved</Badge></div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row"><div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-muted/40 px-3 py-3 text-sm"><Link2 className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{referralUrl}</span></div><Button onClick={copyLink} className="rounded-xl"><Copy className="mr-2 h-4 w-4" /> Copy link</Button><Button variant="outline" asChild className="rounded-xl"><a href={referralUrl} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Preview</a></Button></div>
              <p className="mt-3 text-xs text-muted-foreground">Referral code: <strong>{dashboard.profile?.referral_code}</strong> · Commission: 20% of the first eligible verified subscription payment.</p>
            </section>
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {([
                { label: "Referrals", value: String(dashboard.referral_count ?? 0), icon: Users, color: "text-sky-600" },
                { label: "Pending", value: money(totals?.pending_paise ?? 0), icon: Gift, color: "text-amber-600" },
                { label: "Available", value: money(available), icon: Wallet, color: "text-emerald-600" },
                { label: "In payout", value: money(totals?.requested_paise ?? 0), icon: Banknote, color: "text-violet-600" },
                { label: "Paid", value: money(totals?.paid_paise ?? 0), icon: BadgeCheck, color: "text-primary" },
              ] as const).map((item) => <div key={item.label} className="rounded-2xl border bg-card p-4 shadow-soft"><item.icon className={`h-5 w-5 ${item.color}`} /><p className="mt-3 text-xs text-muted-foreground">{item.label}</p><p className="mt-1 text-xl font-bold tabular-nums">{item.value}</p></div>)}
            </section>
            <section className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
              <div className="rounded-3xl border bg-card p-5 shadow-soft">
                <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Commission history</h2><Button variant="ghost" size="icon" onClick={() => void load()} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></Button></div>
                {commissions.length ? <div className="space-y-3">{commissions.map((c) => <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="font-medium">{c.plan_name}</p><p className="text-xs text-muted-foreground">Sale {money(c.gross_amount_paise)} · {new Date(c.created_at).toLocaleDateString("en-IN")}</p><p className="text-xs text-muted-foreground">{c.status === "pending" ? `Available after ${new Date(c.available_at).toLocaleDateString("en-IN")}` : c.status}</p></div><p className="font-semibold text-emerald-700">{money(c.commission_amount_paise)}</p></div>)}</div> : <p className="rounded-xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">No commissions yet. Share your referral link to get started.</p>}
                {globalCommissions.length > 0 && <div className="mt-5 border-t pt-5">
                  <h3 className="font-semibold">International commission ledger</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Foreign-currency commissions are tracked separately. International payout destinations and provider transfers are not enabled yet.</p>
                  <div className="mt-3 space-y-2">{globalCommissions.map((c) => <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                    <div><p className="font-medium">{c.plan_name}</p><p className="text-xs text-muted-foreground">Sale {new Intl.NumberFormat("en", { style: "currency", currency: c.currency }).format(Number(c.gross_amount_minor) / 100)} · {new Date(c.created_at).toLocaleDateString()}</p><p className="text-xs text-muted-foreground">{c.status === "pending" ? "Available after " + new Date(c.available_at).toLocaleDateString() : c.status}</p></div>
                    <p className="font-semibold text-emerald-700">{new Intl.NumberFormat("en", { style: "currency", currency: c.currency }).format(Number(c.commission_amount_minor) / 100)}</p>
                  </div>)}</div>
                </div>}
              </div>
              <div className="rounded-3xl border bg-card p-5 shadow-soft">
                <h2 className="text-lg font-semibold">Your payout UPI ID</h2>
                <p className="mt-1 text-sm text-muted-foreground">Add the UPI ID that should receive your commission. Check it carefully; a payout request stores a snapshot of this ID.</p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourname@bank" maxLength={100} autoComplete="off" />
                  <Button variant="outline" onClick={saveUpi} disabled={savingUpi || !upiId.trim()}>{savingUpi ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Save UPI ID</Button>
                </div>
                {hasUpi && <p className="mt-2 text-xs text-emerald-700">Saved UPI ID: {dashboard?.profile?.payout_upi_id}</p>}
                <div className="my-5 border-t" />
                <h2 className="text-lg font-semibold">Request a payout</h2><p className="mt-1 text-sm text-muted-foreground">Minimum request ₹500. Only approved, matured commissions can be requested.</p>
                <div className="mt-4 rounded-2xl bg-emerald-500/10 p-4"><p className="text-xs text-muted-foreground">Available to request</p><p className="text-3xl font-bold text-emerald-700">{money(available)}</p></div>
                <label className="mb-2 mt-4 block text-sm font-medium">Note for the payout team (optional)</label><Textarea rows={3} maxLength={500} value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} placeholder="Best time to contact you, or a payout query…" />
                <Button className="mt-3 w-full rounded-xl" disabled={busy || available < 50000 || !hasUpi} onClick={requestPayout}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />} Request {available >= 50000 ? money(available) : "₹500 minimum"}</Button>
                <p className="mt-2 text-xs text-muted-foreground">A payout request cannot be submitted until you save a valid UPI ID. HumanLink staff will verify the beneficiary before transferring funds. Never share your UPI PIN or OTP.</p>
              </div>
            </section>
            <section className="rounded-3xl border bg-card p-5 shadow-soft">
              <h2 className="mb-3 text-lg font-semibold">Payout requests</h2>
              {payouts.length ? <div className="space-y-2">{payouts.map((p) => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="font-medium">{money(p.amount_paise)}</p><p className="text-xs text-muted-foreground">{new Date(p.requested_at).toLocaleDateString("en-IN")} {p.payout_reference ? `· Ref: ${p.payout_reference}` : ""}</p>{p.admin_note && <p className="text-xs text-muted-foreground">{p.admin_note}</p>}</div><Badge variant={p.status === "paid" ? "default" : "secondary"}>{p.status}</Badge></div>)}</div> : <p className="text-sm text-muted-foreground">No payout requests yet.</p>}
            </section>
          </>
        ) : dashboard.profile?.status === "pending" ? <div className="rounded-3xl border bg-amber-500/10 p-8 text-center"><Loader2 className="mx-auto h-8 w-8 text-amber-600" /><h2 className="mt-3 text-xl font-semibold">Your application is under review</h2><p className="mt-2 text-sm text-muted-foreground">Your unique code is reserved now. You can share your code with the HumanLink team for application follow-up, but referral tracking and commission attribution activate only after approval.</p>{applicationCode && <div className="mx-auto mt-5 max-w-sm rounded-2xl border bg-card p-4"><p className="text-xs uppercase tracking-wider text-muted-foreground">Your unique partner code</p><p className="mt-2 font-mono text-2xl font-bold tracking-widest">{applicationCode}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => { void navigator.clipboard.writeText(applicationCode).then(() => toast.success("Partner code copied")).catch(() => toast.error("Could not copy code")); }}>Copy code</Button></div>}</div>
          : <div className="rounded-3xl border bg-muted/40 p-8 text-center"><h2 className="text-xl font-semibold">{statusLabel(dashboard.profile?.status ?? "pending")}</h2><p className="mt-2 text-sm text-muted-foreground">Contact HumanLink support if you believe this status is incorrect.</p></div>}
      </>
    )}
    <p className="text-xs leading-5 text-muted-foreground">Partner participation is free. No earnings are promised. Commissions are earned only on verified first subscription payments by new referred customers, are subject to a 7-day hold and admin approval, and may be reversed for refunds, chargebacks or fraud. Partners are independent promoters, not employees or authorised agents to make guarantees on HumanLink's behalf. See <Link to="/terms-of-service" className="underline">Terms</Link> and <Link to="/refund-cancellation" className="underline">Refund policy</Link>.</p>
  </div>;
}
