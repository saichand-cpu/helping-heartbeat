import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Building2, Loader2, RefreshCw, Search, Shield, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin-partners")({ component: AdminPartnersPage });

type Partner = {
  user_id: string; referral_code: string; status: string; application_note: string | null;
  created_at: string; reviewed_at: string | null; payout_upi_id: string | null;
  full_name: string | null; email: string | null; phone: string | null;
  country: string | null; state: string | null; city: string | null; profession: string | null;
  account_type: string | null; org_type: string | null; bio: string | null; website_url: string | null;
  skills: string[] | null; languages: string[] | null; referred_count: number;
  commission_total_paise: number; commission_paid_paise: number;
};
type Commission = { id: string; partner_user_id: string; referred_user_id: string; plan_name: string; gross_amount_paise: number; commission_amount_paise: number; status: string; available_at: string; created_at: string };
type Payout = { id: string; partner_user_id: string; amount_paise: number; status: string; partner_note: string | null; payout_reference: string | null; payout_upi_id: string | null; requested_at: string };
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format((paise || 0) / 100);
const display = (value: string | null | undefined) => value?.trim() || "Not provided";

function AdminPartnersPage() {
  const { isAdmin, loading: roleLoading } = useIsAdmin();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [references, setReferences] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const db = supabase as any;
    const [p, c, w] = await Promise.all([
      db.rpc("admin_list_humanlink_partners"),
      db.from("humanlink_partner_commissions").select("*").order("created_at", { ascending: false }).limit(250),
      db.from("humanlink_partner_payout_requests").select("*").order("requested_at", { ascending: false }).limit(250),
    ]);
    const error = p.error || c.error || w.error;
    if (error) toast.error(error.message);
    setPartners(p.data ?? []);
    setCommissions(c.data ?? []);
    setPayouts(w.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter(p => [p.referral_code,p.full_name,p.email,p.phone,p.user_id,p.city,p.state,p.country,p.profession,p.status]
      .some(value => value?.toLowerCase().includes(q)));
  }, [partners, search]);

  const reviewPartner = async (userId: string, decision: "active" | "rejected" | "suspended") => {
    setBusy(userId);
    const { error } = await (supabase as any).rpc("admin_review_humanlink_partner", { _partner_user_id: userId, _decision: decision, _admin_note: null });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success(`Partner ${decision}`); await load(); }
  };

  const approveCommission = async (id: string) => {
    setBusy(id);
    const { error } = await (supabase as any).rpc("admin_approve_humanlink_commission", { _commission_id: id });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success("Commission approved for payout"); await load(); }
  };

  const reverseCommission = async (id: string) => {
    const reason = window.prompt("Reason for reversing this unpaid commission (refund, chargeback, duplicate, fraud or policy review):");
    if (!reason?.trim()) return;
    setBusy(id);
    const { error } = await (supabase as any).rpc("admin_reverse_humanlink_commission", { _commission_id: id, _reason: reason.trim() });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success("Unpaid commission reversed with an audit reason"); await load(); }
  };

  const reviewPayout = async (id: string, decision: "paid" | "rejected") => {
    const reference = references[id]?.trim() ?? "";
    if (decision === "paid" && !reference) { toast.error("Enter the bank / UPI transaction reference before marking paid"); return; }
    setBusy(id);
    const { error } = await (supabase as any).rpc("admin_review_humanlink_payout", {
      _request_id: id, _decision: decision, _payout_reference: reference || null, _admin_note: null,
    });
    setBusy(null);
    if (error) toast.error(error.message); else { toast.success(decision === "paid" ? "Payout marked paid" : "Payout rejected; commission returned to available"); await load(); }
  };

  if (roleLoading) return <div className="p-10 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>;
  if (!isAdmin) return <div className="mx-auto mt-16 max-w-lg rounded-3xl border bg-card p-10 text-center"><Shield className="mx-auto h-10 w-10 text-destructive" /><h1 className="mt-4 text-2xl font-bold">Admin access required</h1><p className="mt-2 text-sm text-muted-foreground">This area is restricted to HumanLink administrators.</p></div>;

  const pendingPartners = partners.filter(p => p.status === "pending").length;
  const pendingCommissions = commissions.filter(c => c.status === "pending").length;
  const pendingPayouts = payouts.filter(p => p.status === "requested").length;

  return <div className="mx-auto max-w-7xl space-y-6 pb-24">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /><h1 className="text-3xl font-bold">Partner operations</h1><Badge>Admin</Badge></div><p className="mt-1 text-sm text-muted-foreground">Search applicants by unique code, review their complete profile, approve partners and manage commissions.</p></div><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button></header>
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {([{ icon: Building2, label: "Total applicants", value: partners.length },{ icon: BadgeCheck, label: "Pending applications", value: pendingPartners },{ icon: Wallet, label: "Pending commissions", value: pendingCommissions },{ icon: Wallet, label: "Payout requests", value: pendingPayouts }] as const).map(item => <div key={item.label} className="rounded-2xl border bg-card p-4"><item.icon className="h-5 w-5 text-primary" /><p className="mt-3 text-xs text-muted-foreground">{item.label}</p><p className="text-2xl font-bold">{item.value}</p></div>)}
    </section>
    <section className="rounded-3xl border bg-card p-5 shadow-soft">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-xl font-semibold">Partner applications</h2><p className="text-xs text-muted-foreground">Unique code is generated when someone applies. Search by code, name, email, phone or location.</p></div><div className="relative w-full sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search unique partner code…" /></div></div>
      {loading ? <div className="p-8 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div> : filteredPartners.length ? <div className="space-y-3">{filteredPartners.map(p => <article key={p.user_id} className="rounded-2xl border p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><Badge variant={p.status === "active" ? "default" : p.status === "pending" ? "secondary" : "outline"}>{p.status}</Badge><span className="text-lg font-semibold">{display(p.full_name)}</span><span className="rounded-lg bg-primary/10 px-2 py-1 font-mono text-sm font-bold tracking-wider">{p.referral_code}</span></div>
          <p className="mt-2 text-sm">{display(p.email)} · {display(p.phone)}</p>
          <p className="text-xs text-muted-foreground">{[p.city,p.state,p.country].filter(Boolean).join(", ") || "Location not provided"} · Applied {new Date(p.created_at).toLocaleString("en-IN")}</p>
          <p className="mt-2 text-sm">{p.application_note || "No application note supplied."}</p>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <p><span className="text-muted-foreground">Profession:</span> {display(p.profession)}</p><p><span className="text-muted-foreground">Account:</span> {display(p.account_type)}</p><p><span className="text-muted-foreground">Organisation:</span> {display(p.org_type)}</p>
            <p><span className="text-muted-foreground">Website:</span> {p.website_url ? <a className="text-primary underline" href={p.website_url} target="_blank" rel="noreferrer">{p.website_url}</a> : "Not provided"}</p><p><span className="text-muted-foreground">Languages:</span> {p.languages?.join(", ") || "Not provided"}</p><p><span className="text-muted-foreground">Skills:</span> {p.skills?.join(", ") || "Not provided"}</p>
          </div>
          {p.bio && <p className="mt-2 rounded-lg bg-muted/50 p-3 text-sm">{p.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground"><span>Referrals: {p.referred_count ?? 0}</span><span>Commission generated: {money(p.commission_total_paise ?? 0)}</span><span>Commission paid: {money(p.commission_paid_paise ?? 0)}</span><span>UPI: {display(p.payout_upi_id)}</span></div>
          <p className="mt-2 break-all text-[11px] text-muted-foreground">User ID: {p.user_id}{p.reviewed_at ? ` · Reviewed ${new Date(p.reviewed_at).toLocaleString("en-IN")}` : ""}</p>
        </div><div className="flex flex-wrap gap-2 lg:max-w-40 lg:justify-end">
          {p.status !== "active" && <Button size="sm" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"active")}>Approve</Button>}
          {p.status !== "rejected" && <Button size="sm" variant="outline" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"rejected")}>Reject</Button>}
          {p.status === "active" && <Button size="sm" variant="destructive" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"suspended")}>Suspend</Button>}
        </div></div>
      </article>)}</div> : <p className="py-8 text-center text-sm text-muted-foreground">{search ? "No applicant matches that code or search." : "No partner applications yet."}</p>}
    </section>
    {!loading && <>
      <section className="rounded-3xl border bg-card p-5 shadow-soft"><h2 className="mb-4 text-xl font-semibold">Commission review</h2>{commissions.length ? <div className="space-y-2">{commissions.map(c => <div key={c.id} className="flex flex-col gap-2 rounded-xl border p-3 md:flex-row md:items-center"><div className="min-w-0 flex-1"><p className="font-medium">{c.plan_name} · {money(c.gross_amount_paise)} sale</p><p className="text-xs text-muted-foreground">Partner {c.partner_user_id} · Customer {c.referred_user_id}</p><p className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("en-IN")} · Available {new Date(c.available_at).toLocaleDateString("en-IN")}</p></div><div className="flex items-center gap-3"><strong className="text-emerald-700">{money(c.commission_amount_paise)}</strong><Badge variant="secondary">{c.status}</Badge>{c.status === "pending" && <Button size="sm" disabled={busy === c.id || new Date(c.available_at) > new Date()} onClick={() => void approveCommission(c.id)}>Approve</Button>}{(c.status === "pending" || c.status === "approved") && <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => void reverseCommission(c.id)}>Reverse</Button>}</div></div>)}</div> : <p className="text-sm text-muted-foreground">No commission records yet.</p>}</section>
      <section className="rounded-3xl border bg-card p-5 shadow-soft"><h2 className="mb-4 text-xl font-semibold">Payout queue</h2>{payouts.filter(p => p.status === "requested").length ? <div className="space-y-3">{payouts.filter(p => p.status === "requested").map(p => <div key={p.id} className="rounded-2xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{money(p.amount_paise)}</p><p className="text-xs text-muted-foreground">Partner {p.partner_user_id} · Requested {new Date(p.requested_at).toLocaleString("en-IN")}</p><p className="mt-1 text-sm text-muted-foreground">{p.partner_note || "No note"}</p><p className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm"><strong>Pay to UPI:</strong> {p.payout_upi_id || "Missing — contact partner before payment"}</p></div><Badge variant="secondary">Requested</Badge></div><div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input placeholder="Bank / UPI transaction reference (required)" value={references[p.id] ?? ""} onChange={e => setReferences(prev => ({ ...prev, [p.id]: e.target.value }))} /><Button disabled={busy === p.id} onClick={() => void reviewPayout(p.id,"paid")}>Mark paid</Button><Button variant="outline" disabled={busy === p.id} onClick={() => void reviewPayout(p.id,"rejected")}>Reject</Button></div></div>)}</div> : <p className="text-sm text-muted-foreground">No payout requests waiting.</p>}</section>
    </>}
    <p className="text-xs leading-5 text-muted-foreground">Applicant contact and payout details are visible only to admins. Verify identity and payout destination independently before approval or payment. Never request passwords, OTPs or full card details.</p>
  </div>;
}
