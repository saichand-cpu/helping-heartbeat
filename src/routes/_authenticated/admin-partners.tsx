import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Building2, Loader2, RefreshCw, Shield, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin-partners")({ component: AdminPartnersPage });

type Partner = { user_id: string; referral_code: string; status: string; application_note: string | null; created_at: string; reviewed_at: string | null };
type Commission = { id: string; partner_user_id: string; referred_user_id: string; plan_name: string; gross_amount_paise: number; commission_amount_paise: number; status: string; available_at: string; created_at: string };
type Payout = { id: string; partner_user_id: string; amount_paise: number; status: string; partner_note: string | null; payout_reference: string | null; payout_upi_id: string | null; requested_at: string };
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format((paise || 0) / 100);

function AdminPartnersPage() {
  const { isAdmin, loading: roleLoading } = useIsAdmin();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [references, setReferences] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const db = supabase as any;
    const [p, c, w] = await Promise.all([
      db.from("humanlink_partner_profiles").select("*").order("created_at", { ascending: false }).limit(250),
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
    <header className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2"><Shield className="h-5 w-5 text-primary" /><h1 className="text-3xl font-bold">Partner operations</h1><Badge>Admin</Badge></div><p className="mt-1 text-sm text-muted-foreground">Review partner applications, verify commissions and reconcile payouts.</p></div><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button></header>
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {([
        { icon: Building2, label: "Total partners", value: partners.length },
        { icon: BadgeCheck, label: "Pending applications", value: pendingPartners },
        { icon: Wallet, label: "Pending commissions", value: pendingCommissions },
        { icon: Wallet, label: "Payout requests", value: pendingPayouts },
      ] as const).map((item) => <div key={item.label} className="rounded-2xl border bg-card p-4"><item.icon className="h-5 w-5 text-primary" /><p className="mt-3 text-xs text-muted-foreground">{item.label}</p><p className="text-2xl font-bold">{item.value}</p></div>)}
    </section>
    {loading ? <div className="rounded-2xl border bg-card p-10 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div> : <>
      <section className="rounded-3xl border bg-card p-5 shadow-soft"><h2 className="mb-4 text-xl font-semibold">Partner applications</h2>{partners.length ? <div className="space-y-3">{partners.map(p => <div key={p.user_id} className="flex flex-col gap-3 rounded-2xl border p-4 md:flex-row md:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant={p.status === "active" ? "default" : "secondary"}>{p.status}</Badge><span className="font-mono text-xs">{p.user_id}</span></div><p className="mt-2 text-sm">{p.application_note || "No application note supplied."}</p><p className="mt-1 text-xs text-muted-foreground">Applied {new Date(p.created_at).toLocaleString("en-IN")} · Code {p.referral_code}</p></div><div className="flex flex-wrap gap-2">{p.status !== "active" && <Button size="sm" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"active")}>Approve</Button>}{p.status !== "rejected" && <Button size="sm" variant="outline" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"rejected")}>Reject</Button>}{p.status === "active" && <Button size="sm" variant="destructive" disabled={busy === p.user_id} onClick={() => void reviewPartner(p.user_id,"suspended")}>Suspend</Button>}</div></div>)}</div> : <p className="text-sm text-muted-foreground">No partner applications yet.</p>}</section>
      <section className="rounded-3xl border bg-card p-5 shadow-soft"><h2 className="mb-4 text-xl font-semibold">Commission review</h2>{commissions.length ? <div className="space-y-2">{commissions.map(c => <div key={c.id} className="flex flex-col gap-2 rounded-xl border p-3 md:flex-row md:items-center"><div className="min-w-0 flex-1"><p className="font-medium">{c.plan_name} · {money(c.gross_amount_paise)} sale</p><p className="text-xs text-muted-foreground">Partner {c.partner_user_id} · Customer {c.referred_user_id}</p><p className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("en-IN")} · Available {new Date(c.available_at).toLocaleDateString("en-IN")}</p></div><div className="flex items-center gap-3"><strong className="text-emerald-700">{money(c.commission_amount_paise)}</strong><Badge variant="secondary">{c.status}</Badge>{c.status === "pending" && <Button size="sm" disabled={busy === c.id || new Date(c.available_at) > new Date()} onClick={() => void approveCommission(c.id)}>Approve</Button>}{(c.status === "pending" || c.status === "approved") && <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => void reverseCommission(c.id)}>Reverse</Button>}</div></div>)}</div> : <p className="text-sm text-muted-foreground">No commission records yet.</p>}</section>
      <section className="rounded-3xl border bg-card p-5 shadow-soft"><h2 className="mb-4 text-xl font-semibold">Payout queue</h2>{payouts.filter(p => p.status === "requested").length ? <div className="space-y-3">{payouts.filter(p => p.status === "requested").map(p => <div key={p.id} className="rounded-2xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{money(p.amount_paise)}</p><p className="text-xs text-muted-foreground">Partner {p.partner_user_id} · Requested {new Date(p.requested_at).toLocaleString("en-IN")}</p><p className="mt-1 text-sm text-muted-foreground">{p.partner_note || "No note"}</p><p className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm"><strong>Pay to UPI:</strong> {p.payout_upi_id || "Missing — contact partner before payment"}</p></div><Badge variant="secondary">Requested</Badge></div><div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input placeholder="Bank / UPI transaction reference (required)" value={references[p.id] ?? ""} onChange={e => setReferences(prev => ({ ...prev, [p.id]: e.target.value }))} /><Button disabled={busy === p.id} onClick={() => void reviewPayout(p.id,"paid")}>Mark paid</Button><Button variant="outline" disabled={busy === p.id} onClick={() => void reviewPayout(p.id,"rejected")}>Reject</Button></div></div>)}</div> : <p className="text-sm text-muted-foreground">No payout requests waiting.</p>}</section>
    </>}
    <p className="text-xs leading-5 text-muted-foreground">Before paying, independently verify the partner's identity and payout destination using the approved finance process. Requested commissions must have their payout request rejected before they can be reversed; already-paid commissions require separate finance recovery handling. Store the payment reference and reconcile it with the bank / UPI statement. Never request passwords, OTPs or full card details.</p>
  </div>;
}
