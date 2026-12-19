import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, Building2, Search, Users, MapPin, GraduationCap, BadgeCheck, LockKeyhole, Plus, RefreshCw, CalendarDays, MessageSquare, Send, FileUp, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { RazorpayCheckoutModal } from "@/components/site/RazorpayCheckoutModal";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/jobs")({ component: JobsTalentPage });

type Candidate = {
  user_id: string; headline: string; profession: string; experience_years: number;
  education: string; skills: string[]; location: string; employment_preference: string;
};
type Job = {
  id: string; employer_user_id: string; company_name: string; title: string;
  description: string; location: string; employment_type: string;
  salary_min: number | null; salary_max: number | null; skills: string[];
  status: string; created_at: string;
};

const db = supabase as any;
const employmentOptions = [
  ["full_time", "Full-time"], ["part_time", "Part-time"], ["contract", "Contract"],
  ["internship", "Internship"], ["remote", "Remote"],
];

function JobsTalentPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasRecruiterPlan, setHasRecruiterPlan] = useState(false);
  const [openCheckout, setOpenCheckout] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [resumePath, setResumePath] = useState("");
  const [messageDrafts, setMessageDrafts] = useState<Record<string,string>>({});
  const [interviewDrafts, setInterviewDrafts] = useState<Record<string,string>>({});
  const [tab, setTab] = useState<"jobs" | "candidates" | "my-profile" | "my-jobs">("jobs");
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [candidateProfile, setCandidateProfile] = useState({
    headline: "", profession: "", experience_years: "0", education: "",
    skills: "", location: "", employment_preference: "any", discoverable: false,
  });
  const [jobDraft, setJobDraft] = useState({
    company_name: "", title: "", description: "", location: "",
    employment_type: "full_time", salary_min: "", salary_max: "", skills: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id ?? null;
    setUserId(uid);
    if (!uid) { setLoading(false); return; }

    const [plan, profile, jobRows, appRows, messageRows, interviewRows] = await Promise.all([
      db.from("subscriptions").select("id").eq("user_id", uid).eq("tier", "recruiter")
        .eq("status", "active").gt("expires_at", new Date().toISOString()).limit(1),
      db.from("humanlink_candidate_profiles").select("*").eq("user_id", uid).maybeSingle(),
      db.from("humanlink_jobs").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("humanlink_job_applications").select("id, job_id, candidate_user_id, status, cover_note, created_at").order("created_at", { ascending: false }).limit(100),
      db.from("humanlink_messages").select("*").order("created_at", { ascending: true }).limit(300),
      db.from("humanlink_interviews").select("*").order("scheduled_at", { ascending: true }).limit(100),
    ]);
    setHasRecruiterPlan(Boolean(plan.data?.length));
    if (profile.data) { setResumePath(profile.data.resume_path ?? ""); setCandidateProfile({
      headline: profile.data.headline ?? "", profession: profile.data.profession ?? "",
      experience_years: String(profile.data.experience_years ?? 0), education: profile.data.education ?? "",
      skills: (profile.data.skills ?? []).join(", "), location: profile.data.location ?? "",
      employment_preference: profile.data.employment_preference ?? "any", discoverable: Boolean(profile.data.discoverable),
    }); }
    setJobs((jobRows.data ?? []) as Job[]);
    setApplications(appRows.data ?? []);
    setMessages(messageRows.data ?? []);
    setInterviews(interviewRows.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    return jobs.filter(j => j.status === "open" &&
      (!q || [j.title,j.company_name,j.description,...(j.skills ?? [])].some(v => v?.toLowerCase().includes(q))) &&
      (!loc || j.location?.toLowerCase().includes(loc)));
  }, [jobs, search, locationFilter]);

  useEffect(() => {
    if (tab !== "jobs" || !hasRecruiterPlan || (!search.trim() && !locationFilter.trim()) || !userId) return;
    const timer = window.setTimeout(() => {
      void db.from("humanlink_recruiter_search_events").insert({
        actor_user_id: userId, search_type: "job_search",
        query_text: search.trim() || null, location_filter: locationFilter.trim() || null,
        filters: { source: "jobs_talent_workspace" }, result_count: filteredJobs.length,
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [tab, userId, hasRecruiterPlan, search, locationFilter, filteredJobs.length]);

  const searchCandidates = async () => {
    if (!hasRecruiterPlan) { setOpenCheckout(true); return; }
    const q = search.trim();
    const loc = locationFilter.trim();
    let query = db.from("humanlink_candidate_profiles").select("user_id, headline, profession, experience_years, education, skills, location, employment_preference").eq("discoverable", true).limit(60);
    if (q) query = query.or(`headline.ilike.%${q.replace(/[%_,]/g," ")}%,profession.ilike.%${q.replace(/[%_,]/g," ")}%,education.ilike.%${q.replace(/[%_,]/g," ")}%`);
    if (loc) query = query.ilike("location", `%${loc.replace(/[%_]/g," ")}%`);
    const { data, error } = await query;
    if (error) { toast.error(error.message); return; }
    const visible = (data ?? []).filter((c: Candidate) => c.user_id !== userId);
    setCandidates(visible);
    void db.from("humanlink_recruiter_search_events").insert({
      actor_user_id: userId, search_type: "candidate_search", query_text: q || null,
      location_filter: loc || null, filters: { source: "jobs_talent_workspace" }, result_count: visible.length,
    });
  };

  const uploadResume = async (file?: File) => {
    if (!userId || !file) return;
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type) || file.size > 10 * 1024 * 1024) { toast.error("Upload a PDF or DOCX file up to 10 MB"); return; }
    setSaving(true);
    const path = userId + "/" + Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error: uploadError } = await supabase.storage.from("humanlink-resumes").upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) { setSaving(false); toast.error(uploadError.message); return; }
    const { error } = await db.from("humanlink_candidate_profiles").upsert({ user_id: userId, resume_path: path });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setResumePath(path); toast.success("Resume uploaded privately");
  };

  const sendApplicationMessage = async (application: any) => {
    const job = jobs.find(j => j.id === application.job_id);
    const recipient = application.candidate_user_id === userId ? job?.employer_user_id : application.candidate_user_id;
    const body = (messageDrafts[application.id] ?? "").trim();
    if (!recipient || !body || !userId) return;
    const { error } = await db.from("humanlink_messages").insert({ application_id: application.id, sender_user_id: userId, recipient_user_id: recipient, body });
    if (error) { toast.error(error.message); return; }
    setMessageDrafts(p => ({ ...p, [application.id]: "" })); toast.success("Message sent"); await load();
  };

  const scheduleInterview = async (application: any) => {
    const scheduled = interviewDrafts[application.id];
    const job = jobs.find(j => j.id === application.job_id);
    if (!scheduled || !job || !userId) return;
    const { error } = await db.from("humanlink_interviews").insert({
      application_id: application.id, employer_user_id: userId, candidate_user_id: application.candidate_user_id,
      scheduled_at: new Date(scheduled).toISOString(), duration_minutes: 30,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Interview invitation sent"); await load();
  };

  const updateInterview = async (id: string, status: string) => {
    const { error } = await db.from("humanlink_interviews").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Interview updated"); await load();
  };

  const openResume = async (candidateId: string) => {
    const { data: profile, error: profileError } = await db.from("humanlink_candidate_profiles").select("resume_path").eq("user_id", candidateId).maybeSingle();
    if (profileError || !profile?.resume_path) { toast.error("No resume has been shared"); return; }
    const { data, error } = await supabase.storage.from("humanlink-resumes").createSignedUrl(profile.resume_path, 60);
    if (error || !data?.signedUrl) { toast.error(error?.message ?? "Resume access unavailable"); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const saveCandidateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    const { error } = await db.from("humanlink_candidate_profiles").upsert({
      user_id: userId, headline: candidateProfile.headline.trim(),
      profession: candidateProfile.profession.trim(),
      experience_years: Number(candidateProfile.experience_years || 0),
      education: candidateProfile.education.trim(),
      skills: candidateProfile.skills.split(",").map((x: string) => x.trim()).filter(Boolean),
      location: candidateProfile.location.trim(),
      employment_preference: candidateProfile.employment_preference,
      discoverable: candidateProfile.discoverable, updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(candidateProfile.discoverable ? "Your profile is now discoverable by subscribed recruiters" : "Candidate profile saved privately");
  };

  const publishJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasRecruiterPlan) { setOpenCheckout(true); return; }
    if (!userId) return;
    setSaving(true);
    const { error } = await db.from("humanlink_jobs").insert({
      employer_user_id: userId, company_name: jobDraft.company_name.trim(),
      title: jobDraft.title.trim(), description: jobDraft.description.trim(),
      location: jobDraft.location.trim(), employment_type: jobDraft.employment_type,
      salary_min: jobDraft.salary_min ? Number(jobDraft.salary_min) : null,
      salary_max: jobDraft.salary_max ? Number(jobDraft.salary_max) : null,
      skills: jobDraft.skills.split(",").map((x: string) => x.trim()).filter(Boolean),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Job published");
    setJobDraft({ company_name:"", title:"", description:"", location:"", employment_type:"full_time", salary_min:"", salary_max:"", skills:"" });
    await load();
    setTab("my-jobs");
  };

  const apply = async (jobId: string) => {
    if (!userId) return;
    const { error } = await db.from("humanlink_job_applications").insert({ job_id: jobId, candidate_user_id: userId });
    if (error) return toast.error(error.code === "23505" ? "You have already applied for this job" : error.message);
    toast.success("Application submitted");
    await load();
  };

  const reviewApplication = async (id: string, status: string) => {
    if (saving) return;
    setSaving(true);
    const { error } = await db.rpc("humanlink_review_application", { p_application_id: id, p_status: status });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Application status updated");
    await load();
  };

  const myJobs = jobs.filter(j => j.employer_user_id === userId);
  const myApplications = applications.filter(a => a.candidate_user_id === userId);
  const employerApplications = applications.filter(a => myJobs.some(j => j.id === a.job_id));

  if (loading) return <div className="mx-auto max-w-6xl p-10 text-center text-muted-foreground">Loading Jobs & Talent…</div>;

  return <div className="mx-auto max-w-6xl space-y-6 pb-24 lg:pb-8">
    <header className="rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><div className="flex items-center gap-2 text-primary"><BriefcaseBusiness className="h-5 w-5"/><span className="text-xs font-bold uppercase tracking-widest">HumanLink Careers</span></div>
          <h1 className="mt-2 text-3xl md:text-4xl font-bold">Jobs & Talent</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">A professional hiring network connecting employers and HR teams with people who want to work. Job seeker profiles and applications are free.</p>
        </div>
        <div className="rounded-2xl border bg-card p-4 min-w-52"><div className="text-xs text-muted-foreground">Employer / HR subscription</div><div className="text-2xl font-black">₹3,000<span className="text-sm font-medium text-muted-foreground"> / month</span></div><Badge variant={hasRecruiterPlan ? "default" : "secondary"} className="mt-2">{hasRecruiterPlan ? "Talent Search active" : "Recruiter access locked"}</Badge>
          {!hasRecruiterPlan && <Button className="mt-3 w-full" onClick={() => setOpenCheckout(true)}>Unlock Talent Search</Button>}
        </div>
      </div>
    </header>

    <nav aria-label="Jobs and talent sections" className="flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {([
        ["jobs","Find jobs"],["candidates","Find candidates"],["my-profile","My candidate profile"],["my-jobs","My hiring & applications"],
      ] as const).map(([key,label]) => <Button key={key} size="sm" className="shrink-0 whitespace-nowrap" variant={tab===key ? "default":"outline"} onClick={() => {setTab(key); if(key==="candidates" && hasRecruiterPlan) void searchCandidates();}}>{label}</Button>)}
      <Button size="sm" className="shrink-0" variant="ghost" onClick={() => void load()}><RefreshCw className="mr-1 h-4 w-4"/>Refresh</Button>
    </nav>

    {tab === "jobs" && <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search job title, company or skill"/><Input value={locationFilter} onChange={e=>setLocationFilter(e.target.value)} placeholder="City or remote"/></div>
      <div className="grid gap-4 md:grid-cols-2">{filteredJobs.map(job=><article key={job.id} className="rounded-2xl border bg-card p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{job.title}</h2><p className="text-sm text-muted-foreground">{job.company_name}</p></div><Badge>{job.employment_type.replace("_"," ")}</Badge></div>
        <p className="mt-3 text-sm text-muted-foreground line-clamp-4">{job.description}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3"/>{job.location || "Location flexible"}</span>{job.salary_min != null && <span>₹{job.salary_min.toLocaleString("en-IN")} – ₹{(job.salary_max ?? job.salary_min).toLocaleString("en-IN")}</span>}</div>
        <div className="mt-3 flex flex-wrap gap-1">{(job.skills ?? []).map(s=><Badge key={s} variant="secondary">{s}</Badge>)}</div>
        <Button className="mt-4" size="sm" onClick={()=>void apply(job.id)} disabled={myApplications.some(a=>a.job_id===job.id)}> {myApplications.some(a=>a.job_id===job.id) ? "Applied" : "Apply for this job"}</Button>
      </article>)}</div>
      {!filteredJobs.length && <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No open jobs match these filters yet.</div>}
    </section>}

    {tab === "candidates" && <section className="space-y-4">
      {!hasRecruiterPlan ? <div className="rounded-3xl border bg-card p-8 text-center"><LockKeyhole className="mx-auto h-9 w-9 text-primary"/><h2 className="mt-3 text-xl font-bold">Candidate search is a paid employer feature</h2><p className="mt-2 text-sm text-muted-foreground">Employers, HR teams and recruiters can search candidate profiles for ₹3,000 per month. Only candidates who opt in are listed.</p><Button className="mt-4" onClick={()=>setOpenCheckout(true)}>Subscribe · ₹3,000/month</Button></div> :
      <><div className="grid gap-3 sm:grid-cols-[1fr_220px_auto]"><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Role, skills, qualification or experience"/><Input value={locationFilter} onChange={e=>setLocationFilter(e.target.value)} placeholder="City or region"/><Button onClick={()=>void searchCandidates()}><Search className="mr-2 h-4 w-4"/>Search</Button></div>
      <div className="grid gap-3 md:grid-cols-2">{candidates.map(c=><article key={c.user_id} className="rounded-2xl border bg-card p-5"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-primary"/><h3 className="font-bold">{c.headline || c.profession || "Candidate"}</h3></div><p className="mt-2 text-sm text-muted-foreground">{c.profession} · {c.experience_years} years experience</p><p className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1"><MapPin className="h-3 w-3"/>{c.location || "Location not specified"}</p>{c.education && <p className="mt-2 text-sm inline-flex items-center gap-2"><GraduationCap className="h-4 w-4"/>{c.education}</p>}<div className="mt-3 flex flex-wrap gap-1">{c.skills.map(s=><Badge key={s} variant="secondary">{s}</Badge>)}</div><p className="mt-3 text-xs text-muted-foreground">Candidate has opted in to discovery. Contact details are not shared in search results.</p></article>)}</div>
      {!candidates.length && <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Search for candidates by skill, role or location. Only opted-in profiles are shown.</div>}</>}
    </section>}

    {tab === "my-profile" && <form onSubmit={saveCandidateProfile} className="rounded-3xl border bg-card p-5 md:p-7 space-y-4">
      <div><h2 className="text-xl font-bold">Your candidate profile</h2><p className="text-sm text-muted-foreground">Create a free professional profile. You control whether subscribed recruiters can discover it.</p></div>
      <Input required value={candidateProfile.headline} onChange={e=>setCandidateProfile(p=>({...p,headline:e.target.value}))} placeholder="Professional headline (e.g. Java Developer | 3 years)"/>
      <div className="grid gap-3 sm:grid-cols-2"><Input required value={candidateProfile.profession} onChange={e=>setCandidateProfile(p=>({...p,profession:e.target.value}))} placeholder="Current / target role"/><Input type="number" min="0" max="60" step="0.5" value={candidateProfile.experience_years} onChange={e=>setCandidateProfile(p=>({...p,experience_years:e.target.value}))} placeholder="Years of experience"/></div>
      <div className="grid gap-3 sm:grid-cols-2"><Input value={candidateProfile.education} onChange={e=>setCandidateProfile(p=>({...p,education:e.target.value}))} placeholder="Education / qualification"/><Input value={candidateProfile.location} onChange={e=>setCandidateProfile(p=>({...p,location:e.target.value}))} placeholder="Preferred city / region"/></div>
      <Input value={candidateProfile.skills} onChange={e=>setCandidateProfile(p=>({...p,skills:e.target.value}))} placeholder="Skills, comma separated"/>
      <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={candidateProfile.employment_preference} onChange={e=>setCandidateProfile(p=>({...p,employment_preference:e.target.value}))}><option value="any">Any work type</option>{employmentOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
      <label className="flex items-start gap-3 rounded-xl border p-4 text-sm"><input type="checkbox" checked={candidateProfile.discoverable} onChange={e=>setCandidateProfile(p=>({...p,discoverable:e.target.checked}))} className="mt-1"/><span><strong>Allow recruiter discovery</strong><span className="block text-xs text-muted-foreground">When enabled, subscribed employers and HR teams can see your skills, experience, education and location. Your phone, email and resume are not exposed in search.</span></span></label>
      <div className="rounded-xl border p-4 space-y-2"><div className="flex items-center gap-2 text-sm font-semibold"><FileUp className="h-4 w-4"/>Private resume</div><p className="text-xs text-muted-foreground">PDF or DOCX, maximum 10 MB. Only you and subscribed employers you have applied to can access it.</p><input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={saving} onChange={e=>void uploadResume(e.target.files?.[0])}/>{resumePath && <Badge variant="secondary">Resume uploaded</Badge>}</div><Button disabled={saving}>{saving ? "Saving…" : "Save candidate profile"}</Button>
    </form>}

    {tab === "my-jobs" && <section className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={publishJob} className="rounded-3xl border bg-card p-5 space-y-3">
        <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-primary"/><h2 className="text-xl font-bold">Publish a job</h2></div>
        {!hasRecruiterPlan && <p className="text-xs text-muted-foreground">An active Talent Search subscription is required to publish jobs.</p>}
        <Input required value={jobDraft.company_name} onChange={e=>setJobDraft(p=>({...p,company_name:e.target.value}))} placeholder="Company / organisation"/>
        <Input required value={jobDraft.title} onChange={e=>setJobDraft(p=>({...p,title:e.target.value}))} placeholder="Job title"/>
        <Textarea required value={jobDraft.description} onChange={e=>setJobDraft(p=>({...p,description:e.target.value}))} placeholder="Role description and responsibilities" rows={4}/>
        <Input required value={jobDraft.location} onChange={e=>setJobDraft(p=>({...p,location:e.target.value}))} placeholder="Location / remote"/>
        <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={jobDraft.employment_type} onChange={e=>setJobDraft(p=>({...p,employment_type:e.target.value}))}>{employmentOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
        <div className="grid grid-cols-2 gap-2"><Input type="number" min="0" value={jobDraft.salary_min} onChange={e=>setJobDraft(p=>({...p,salary_min:e.target.value}))} placeholder="Min salary / year"/><Input type="number" min="0" value={jobDraft.salary_max} onChange={e=>setJobDraft(p=>({...p,salary_max:e.target.value}))} placeholder="Max salary / year"/></div>
        <Input value={jobDraft.skills} onChange={e=>setJobDraft(p=>({...p,skills:e.target.value}))} placeholder="Required skills, comma separated"/>
        <Button disabled={saving || !hasRecruiterPlan} className="w-full">{saving ? "Publishing…" : "Publish job opening"}</Button>
      </form>
      <div className="rounded-3xl border bg-card p-5 space-y-4"><h2 className="text-xl font-bold">Your job openings</h2>{myJobs.map(j=><article key={j.id} className="rounded-xl border p-3"><div className="font-semibold">{j.title}</div><div className="text-xs text-muted-foreground">{j.company_name} · {j.location}</div><Badge className="mt-2">{j.status}</Badge><div className="mt-2 text-xs text-muted-foreground">{employerApplications.filter(a=>a.job_id===j.id).length} applications</div>
        {employerApplications.filter(a=>a.job_id===j.id).map(a=><div key={a.id} className="mt-3 space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">Applicant · {a.candidate_user_id.slice(0,8)}</span><Badge variant="secondary">{a.status}</Badge></div>
          {a.cover_note && <p className="text-sm">{a.cover_note}</p>}
          {a.status !== "withdrawn" && <><Button size="sm" variant="outline" onClick={()=>void openResume(a.candidate_user_id)}><Download className="mr-1 h-3 w-3"/>View shared resume</Button><div className="flex gap-2"><Input type="datetime-local" value={interviewDrafts[a.id] ?? ""} onChange={e=>setInterviewDrafts(p=>({...p,[a.id]:e.target.value}))}/><Button size="sm" variant="outline" disabled={!hasRecruiterPlan || !interviewDrafts[a.id]} onClick={()=>void scheduleInterview(a)}><CalendarDays className="mr-1 h-3 w-3"/>Invite</Button></div></>}{a.status !== "withdrawn" && <select aria-label="Review application status" className="h-9 w-full rounded-md border bg-background px-2 text-sm" disabled={saving || !hasRecruiterPlan} value={a.status} onChange={e=>void reviewApplication(a.id,e.target.value)}>
            <option value="submitted" disabled>Submitted</option><option value="reviewing">Reviewing</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option><option value="hired">Hired</option>
          </select>}
          <div className="space-y-2 border-t pt-2"><div className="flex items-center gap-2 text-xs font-semibold"><MessageSquare className="h-3 w-3"/>Conversation</div>{messages.filter(m=>m.application_id===a.id).map(m=><div key={m.id} className="rounded-lg bg-muted p-2 text-xs"><span className="font-semibold">{m.sender_user_id===userId ? "You" : "Applicant"}:</span> {m.body}</div>)}<div className="flex gap-2"><Input value={messageDrafts[a.id] ?? ""} onChange={e=>setMessageDrafts(p=>({...p,[a.id]:e.target.value}))} placeholder="Write a message" maxLength={5000}/><Button size="icon" aria-label="Send message" onClick={()=>void sendApplicationMessage(a)} disabled={!(messageDrafts[a.id] ?? "").trim()}><Send className="h-4 w-4"/></Button></div></div>
          {interviews.filter(i=>i.application_id===a.id).map(i=><div key={i.id} className="rounded-lg border p-2 text-xs"><div className="font-semibold">Interview · {new Date(i.scheduled_at).toLocaleString()} · {i.status}</div>{i.status==="proposed" && i.candidate_user_id===userId && <div className="mt-2 flex gap-2"><Button size="sm" onClick={()=>void updateInterview(i.id,"confirmed")}>Confirm</Button><Button size="sm" variant="outline" onClick={()=>void updateInterview(i.id,"cancelled")}>Cancel</Button></div>}</div>)}
        </div>)}</article>)}{!myJobs.length && <p className="text-sm text-muted-foreground">You have not published any jobs yet.</p>}<h3 className="pt-3 font-semibold">Your applications</h3>{myApplications.map(a=><article key={a.id} className="rounded-xl border p-3 space-y-2 text-sm"><div className="font-semibold">{jobs.find(j=>j.id===a.job_id)?.title ?? "Job"} · <Badge variant="secondary">{a.status}</Badge></div><div className="text-xs font-semibold">Messages</div>{messages.filter(m=>m.application_id===a.id).map(m=><div key={m.id} className="rounded-lg bg-muted p-2 text-xs"><b>{m.sender_user_id===userId ? "You" : "Employer"}:</b> {m.body}</div>)}<div className="flex gap-2"><Input value={messageDrafts[a.id] ?? ""} onChange={e=>setMessageDrafts(p=>({...p,[a.id]:e.target.value}))} placeholder="Message employer" maxLength={5000}/><Button size="icon" aria-label="Send message" onClick={()=>void sendApplicationMessage(a)} disabled={!(messageDrafts[a.id] ?? "").trim()}><Send className="h-4 w-4"/></Button></div>{interviews.filter(i=>i.application_id===a.id).map(i=><div key={i.id} className="rounded-lg border p-2 text-xs">Interview invitation: {new Date(i.scheduled_at).toLocaleString()} · {i.status}{i.status==="proposed" && <div className="mt-2 flex gap-2"><Button size="sm" onClick={()=>void updateInterview(i.id,"confirmed")}>Confirm</Button><Button size="sm" variant="outline" onClick={()=>void updateInterview(i.id,"cancelled")}>Cancel</Button></div>}</div>)}</article>)}{!myApplications.length && <p className="text-xs text-muted-foreground">Your submitted applications will appear here.</p>}</div>
    </section>}

    <RazorpayCheckoutModal open={openCheckout} defaultTier="recruiter" onOpenChange={setOpenCheckout} onSuccess={()=>void load()}/>
  </div>;
}
