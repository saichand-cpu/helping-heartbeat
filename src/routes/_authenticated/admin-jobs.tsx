import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowLeft, RefreshCw, Search, Users, BriefcaseBusiness, CreditCard, Activity, Download, FileText, MessageSquare, CalendarDays } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin-jobs")({ component: AdminJobsPage });
type Overview = {
  generated_at: string;
  stats: Record<string, number>;
  searches_by_type: any[];
  top_searches: any[];
  recent_searches: any[];
  recruiters: any[];
  jobs: any[];
  applications: any[];
  pipeline: any[];
  candidates: any[];
};
const db = supabase as any;
const tabs = ["Overview", "Search intelligence", "HR & employers", "Jobs", "Applications", "Candidates"] as const;
type Tab = typeof tabs[number];

function moneyMinor(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format((Number(value) || 0) / 100);
}
function stamp(value?: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}
function exportRows(filename: string, rows: any[]) {
  if (!rows.length) return toast.error("No data available to export");
  const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const cell = (value: any) => {
    const raw = Array.isArray(value) || (value && typeof value === "object") ? JSON.stringify(value) : String(value ?? "");
    return '"' + raw.replace(/"/g, '""') + '"';
  };
  const csv = [keys.map(cell).join(","), ...rows.map(row => keys.map(key => cell(row[key])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  URL.revokeObjectURL(url);
}
function Metric({ label, value, icon: Icon, note }: { label: string; value: number | string; icon: any; note?: string }) {
  return <div className="rounded-2xl border bg-card p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-xs font-medium">{label}</span><Icon className="h-4 w-4"/></div><div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>{note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}</div>;
}
function DataTable({ columns, rows, empty = "No records found." }: { columns: [string, (row: any) => any][]; rows: any[]; empty?: string }) {
  return <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/60 text-left"><tr>{columns.map(([name]) => <th key={name} className="px-3 py-3 font-semibold">{name}</th>)}</tr></thead><tbody className="divide-y">{rows.map((row, index) => <tr key={row.id ?? row.user_id ?? index} className="align-top">{columns.map(([name, render]) => <td key={name} className="px-3 py-3">{render(row) ?? "—"}</td>)}</tr>)}</tbody></table>{!rows.length && <div className="p-8 text-center text-sm text-muted-foreground">{empty}</div>}</div>;
}

function AdminJobsPage() {
  const { isAdmin, loading } = useIsAdmin();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("Overview");
  const [filter, setFilter] = useState("");
  const load = useCallback(async () => {
    setBusy(true);
    const { data, error } = await db.rpc("admin_humanlink_talent_overview");
    setBusy(false);
    if (error) { toast.error(error.message || "Unable to load talent administration data"); return; }
    setOverview(data as Overview);
  }, []);
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);
  const q = filter.trim().toLowerCase();
  const matches = (row: any) => !q || Object.values(row).some(value => String(value ?? "").toLowerCase().includes(q));
  const recruiters = useMemo(() => (overview?.recruiters ?? []).filter(matches), [overview, filter]);
  const jobs = useMemo(() => (overview?.jobs ?? []).filter(matches), [overview, filter]);
  const applications = useMemo(() => (overview?.applications ?? []).filter(matches), [overview, filter]);
  const candidates = useMemo(() => (overview?.candidates ?? []).filter(matches), [overview, filter]);
  const recentSearches = useMemo(() => (overview?.recent_searches ?? []).filter(matches), [overview, filter]);
  const topSearches = useMemo(() => (overview?.top_searches ?? []).filter(matches), [overview, filter]);
  if (loading) return <div className="mx-auto max-w-7xl space-y-4 p-6"><Skeleton className="h-12 w-72"/><Skeleton className="h-64 w-full"/></div>;
  if (!isAdmin) return <div className="mx-auto mt-12 max-w-lg rounded-3xl border bg-card p-10 text-center"><h1 className="text-2xl font-bold">Admin access required</h1><p className="mt-2 text-sm text-muted-foreground">Recruiter intelligence and candidate records are restricted to authorised HumanLink administrators.</p><Link to="/admin"><Button className="mt-5">Back to admin</Button></Link></div>;
  const s = overview?.stats ?? {};
  const exportCurrent = () => {
    const data = tab === "Search intelligence" ? recentSearches : tab === "HR & employers" ? recruiters : tab === "Jobs" ? jobs : tab === "Applications" ? applications : tab === "Candidates" ? candidates : [s, ...(overview?.top_searches ?? [])];
    exportRows("humanlink-" + tab.toLowerCase().replace(/[^a-z]+/g,"-") + ".csv", data);
  };
  return <main className="mx-auto max-w-7xl space-y-6 px-4 pb-24 pt-6 md:px-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><Link to="/admin" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4"/>Admin dashboard</Link><div className="flex items-center gap-2"><BriefcaseBusiness className="h-6 w-6 text-primary"/><h1 className="text-3xl font-bold">Job & Talent Control</h1></div><p className="mt-1 text-sm text-muted-foreground">Recruiter behaviour, candidate discovery, employer subscriptions and the full hiring pipeline.</p></div>
      <div className="flex gap-2"><Button variant="outline" onClick={exportCurrent}><Download className="mr-2 h-4 w-4"/>Export CSV</Button><Button onClick={()=>void load()} disabled={busy}><RefreshCw className={busy ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"}/>Refresh</Button></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Candidate profiles" value={s.candidate_profiles ?? 0} icon={Users} note={`${s.discoverable_candidates ?? 0} opted in to recruiter discovery`}/>
      <Metric label="HR / employer accounts" value={s.employer_accounts ?? 0} icon={BriefcaseBusiness}/>
      <Metric label="Active recruiter subscriptions" value={s.recruiter_subscriptions_active ?? 0} icon={CreditCard} note="₹3,000 / month plan"/>
      <Metric label="Recruiter search events" value={s.searches_total ?? 0} icon={Search} note={`${s.searches_7d ?? 0} in last 7 days · ${s.active_searching_accounts_7d ?? 0} active searchers`}/>
      <Metric label="Jobs posted" value={s.jobs_total ?? 0} icon={FileText} note={`${s.jobs_open ?? 0} currently open`}/>
      <Metric label="Applications" value={s.applications_total ?? 0} icon={Activity}/>
      <Metric label="Interviews" value={s.interviews_total ?? 0} icon={CalendarDays}/>
      <Metric label="Application messages" value={s.messages_total ?? 0} icon={MessageSquare}/>
      <Metric label="Recruiter-plan revenue" value={moneyMinor(s.recruiter_revenue_minor ?? 0)} icon={CreditCard} note={`${s.recruiter_payments_count ?? 0} successful payments recorded`}/>
    </section>
    <div className="flex flex-wrap gap-2">{tabs.map(item=><Button key={item} size="sm" variant={tab===item ? "default":"outline"} onClick={()=>{setTab(item);setFilter("");}}>{item}</Button>)}</div>
    {tab !== "Overview" && <div className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground"/><Input className="max-w-md" placeholder="Filter this table by name, company, role, keyword, location…" value={filter} onChange={e=>setFilter(e.target.value)}/><span className="text-xs text-muted-foreground">Live filter</span></div>}
    {busy && !overview && <Skeleton className="h-64 w-full"/>}
    {tab === "Overview" && overview && <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Search activity</h2><div className="space-y-3">{overview.searches_by_type.map((r:any)=><div key={r.search_type} className="flex items-center justify-between rounded-xl bg-muted/50 p-3"><div><div className="font-medium">{r.search_type === "candidate_search" ? "Candidate searches" : "Job searches"}</div><div className="text-xs text-muted-foreground">{r.accounts} accounts · {r.avg_results} average results</div></div><Badge>{r.searches} searches</Badge></div>)}{!overview.searches_by_type.length && <p className="text-sm text-muted-foreground">Search analytics will appear after recruiter search tracking is active.</p>}</div></section>
      <section className="rounded-2xl border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Application pipeline</h2><div className="space-y-2">{overview.pipeline.map((r:any)=><div key={r.status} className="flex items-center justify-between text-sm"><span className="capitalize">{r.status}</span><span className="font-semibold tabular-nums">{r.total}</span></div>)}{!overview.pipeline.length && <p className="text-sm text-muted-foreground">No applications recorded yet.</p>}</div></section>
      <section className="rounded-2xl border bg-card p-5 lg:col-span-2"><h2 className="mb-3 text-lg font-semibold">Most requested talent</h2><DataTable rows={overview.top_searches.slice(0,12)} columns={[["Search type",r=>r.search_type],["Keyword / role",r=>r.query_text],["Location",r=>r.location_filter],["Searches",r=><Badge>{r.searches}</Badge>],["Avg. results",r=>r.avg_results],["Last searched",r=>stamp(r.last_searched_at)]]}/></section>
      <p className="text-xs text-muted-foreground lg:col-span-2">Revenue is shown as recorded recruiter-plan payments only. Search behaviour is collected from the date search tracking is deployed; historical searches cannot be reconstructed.</p>
    </div>}
    {tab === "Search intelligence" && <div className="space-y-5"><section className="rounded-2xl border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Top search patterns</h2><DataTable rows={topSearches} columns={[["Type",r=>r.search_type],["Keyword / role",r=>r.query_text],["Location",r=>r.location_filter],["Filters",r=>JSON.stringify(r.filters ?? {})],["Searches",r=>r.searches],["Avg. results",r=>r.avg_results],["Last activity",r=>stamp(r.last_searched_at)]]}/></section><section className="rounded-2xl border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Recent HR search activity</h2><DataTable rows={recentSearches} columns={[["When",r=>stamp(r.created_at)],["HR / employer",r=><><div>{r.actor_name ?? "Account"}</div><div className="text-xs text-muted-foreground">{r.actor_email}</div></>],["Search type",r=>r.search_type],["Keyword",r=>r.query_text],["Location",r=>r.location_filter],["Filters",r=>JSON.stringify(r.filters ?? {})],["Results",r=>r.result_count]]}/></section></div>}
    {tab === "HR & employers" && <DataTable rows={recruiters} columns={[["Account",r=><><div className="font-medium">{r.full_name ?? "Employer"}</div><div className="text-xs text-muted-foreground">{r.email}</div></>],["Plan",r=>r.plan_name],["Status",r=><Badge variant={r.status==="active" ? "default":"secondary"}>{r.status}</Badge>],["Started",r=>stamp(r.started_at)],["Expires",r=>stamp(r.expires_at)],["Jobs",r=>r.jobs_posted],["Searches",r=>r.searches_made],["Last 7 days",r=>r.searches_last_7d],["Last search",r=>stamp(r.last_search_at)]]}/>}
    {tab === "Jobs" && <DataTable rows={jobs} columns={[["Company / job",r=><><div className="font-medium">{r.company_name}</div><div>{r.title}</div></>],["Employer",r=><><div>{r.employer_name}</div><div className="text-xs text-muted-foreground">{r.employer_email}</div></>],["Location",r=>r.location],["Type",r=>r.employment_type],["Status",r=><Badge>{r.status}</Badge>],["Applications",r=>r.application_count],["Posted",r=>stamp(r.created_at)]]}/>}
    {tab === "Applications" && <DataTable rows={applications} columns={[["Candidate",r=><><div className="font-medium">{r.candidate_name}</div><div className="text-xs text-muted-foreground">{r.candidate_email}</div><div className="text-xs">{r.candidate_profession} · {r.experience_years ?? 0} yrs</div></>],["Job",r=><><div>{r.job_title}</div><div className="text-xs text-muted-foreground">{r.company_name}</div></>],["Employer",r=><><div>{r.employer_name}</div><div className="text-xs text-muted-foreground">{r.employer_email}</div></>],["Status",r=><Badge>{r.status}</Badge>],["Applied",r=>stamp(r.created_at)]]}/>}
    {tab === "Candidates" && <DataTable rows={candidates} columns={[["Candidate",r=><><div className="font-medium">{r.full_name ?? "Candidate"}</div><div className="text-xs text-muted-foreground">{r.email}</div><div className="text-xs">{r.headline}</div></>],["Profession",r=>r.profession],["Experience",r=>`${r.experience_years ?? 0} years`],["Education",r=>r.education],["Skills",r=>(r.skills ?? []).join(", ")],["Location",r=>r.location],["Discovery",r=><Badge variant={r.discoverable ? "default":"secondary"}>{r.discoverable ? "Opted in":"Private"}</Badge>],["Resume",r=>r.has_resume ? "Uploaded":"—"],["Applications",r=>r.applications_count]]}/>}
    <p className="text-xs text-muted-foreground">Personal contact details and candidate records are visible only in this admin-only view. Do not export or share candidate data except for legitimate recruitment operations and applicable consent.</p>
  </main>;
}
