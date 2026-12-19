import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CalendarDays, FileText, MessageCircle, RefreshCw, Send, ShieldCheck, UserRound } from "lucide-react";

type HiringApplication = {
  id: string; job_id: string; candidate_user_id: string; status: string;
  cover_note: string; created_at: string;
  job?: { title: string; company_name: string; employer_user_id: string };
};
type CandidateProfile = {
  user_id: string; headline: string; profession: string; experience_years: number;
  education: string; skills: string[]; location: string;
};
type HiringMessage = { id: string; sender_user_id: string; message: string; created_at: string };
type Interview = {
  id: string; application_id: string; scheduled_at: string; duration_minutes: number;
  mode: string; meeting_link: string | null; location: string | null; status: string;
};

const db = supabase as any;
const stages = ["submitted","screening","reviewing","shortlisted","interview","offer","hired","rejected"];
const stageLabels: Record<string,string> = {
  submitted:"New", screening:"Screening", reviewing:"Under review", shortlisted:"Shortlisted",
  interview:"Interview", offer:"Offer", hired:"Hired", rejected:"Rejected", withdrawn:"Withdrawn",
};

export function RecruiterHiringWorkspace({ userId, hasRecruiterPlan }: { userId: string | null; hasRecruiterPlan: boolean }) {
  const [apps,setApps] = useState<HiringApplication[]>([]);
  const [profiles,setProfiles] = useState<Record<string,CandidateProfile>>({});
  const [selected,setSelected] = useState<string>("");
  const [messages,setMessages] = useState<HiringMessage[]>([]);
  const [interviews,setInterviews] = useState<Interview[]>([]);
  const [history,setHistory] = useState<any[]>([]);
  const [message,setMessage] = useState("");
  const [interviewDate,setInterviewDate] = useState("");
  const [interviewMode,setInterviewMode] = useState("online");
  const [meetingLink,setMeetingLink] = useState("");
  const [interviewLocation,setInterviewLocation] = useState("");
  const [resumeRequests,setResumeRequests] = useState<any[]>([]);
  const [resumeMeta,setResumeMeta] = useState<any>(null);
  const [candidateResume,setCandidateResume] = useState<any>(null);
  const [candidateRequests,setCandidateRequests] = useState<any[]>([]);
  const [candidateApplications,setCandidateApplications] = useState<any[]>([]);
  const [resumeFile,setResumeFile] = useState<File|null>(null);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId || !hasRecruiterPlan) { setApps([]); setLoading(false); return; }
    setLoading(true);
    const {data,error} = await db.from("humanlink_job_applications")
      .select("id,job_id,candidate_user_id,status,cover_note,created_at,job:humanlink_jobs!inner(title,company_name,employer_user_id)")
      .eq("job.employer_user_id",userId).order("created_at",{ascending:false}).limit(200);
    if (error) { toast.error(error.message); setLoading(false); return; }
    const rows = (data ?? []) as HiringApplication[];
    setApps(rows);
    const ids = [...new Set(rows.map(a=>a.candidate_user_id))];
    if (ids.length) {
      const p = await db.from("humanlink_candidate_profiles").select("user_id,headline,profession,experience_years,education,skills,location").in("user_id",ids);
      if (p.error) toast.error(p.error.message);
      else setProfiles(Object.fromEntries((p.data ?? []).map((x:CandidateProfile)=>[x.user_id,x])));
    } else setProfiles({});
    setLoading(false);
  },[userId,hasRecruiterPlan]);

  useEffect(()=>{void load();},[load]);

  useEffect(()=>{ if(!userId) return; let alive=true; const run=async()=>{ const [resume,requests,applications]=await Promise.all([db.from("humanlink_candidate_resumes").select("*").eq("candidate_user_id",userId).maybeSingle(),db.from("humanlink_resume_access_requests").select("id,application_id,employer_user_id,status,requested_at").eq("candidate_user_id",userId).order("requested_at",{ascending:false}),db.from("humanlink_job_applications").select("id,status,created_at,job:humanlink_jobs(title,company_name)").eq("candidate_user_id",userId).order("created_at",{ascending:false}).limit(100)]); if(!alive)return; if(resume.error)toast.error(resume.error.message);else setCandidateResume(resume.data); if(requests.error)toast.error(requests.error.message);else setCandidateRequests(requests.data??[]); if(applications.error)toast.error(applications.error.message);else setCandidateApplications(applications.data??[]); }; void run(); return ()=>{alive=false;}; },[userId]);
  const active = useMemo(()=>apps.find(a=>a.id===selected) ?? null,[apps,selected]);

  const loadDetail = useCallback(async (applicationId:string) => {
    if (!userId) return;
    setSelected(applicationId);
    const [m,i,h,r] = await Promise.all([
      db.from("humanlink_application_messages").select("id,sender_user_id,message,created_at").eq("application_id",applicationId).order("created_at"),
      db.from("humanlink_interviews").select("*").eq("application_id",applicationId).order("scheduled_at"),
      db.from("humanlink_application_status_history").select("*").eq("application_id",applicationId).order("created_at",{ascending:false}),
      db.from("humanlink_resume_access_requests").select("*").eq("application_id",applicationId).maybeSingle(),
    ]);
    if(m.error) toast.error(m.error.message); else setMessages(m.data ?? []);
    if(i.error) toast.error(i.error.message); else setInterviews(i.data ?? []);
    if(h.error) toast.error(h.error.message); else setHistory(h.data ?? []);
    if(r.error) toast.error(r.error.message); else setResumeRequests(r.data ? [r.data] : []);
    const meta = await db.from("humanlink_candidate_resumes").select("*").eq("candidate_user_id",apps.find(a=>a.id===applicationId)?.candidate_user_id).maybeSingle();
    setResumeMeta(meta.data ?? null);
  },[userId,apps]);

  const updateStatus = async (status:string) => {
    if(!active) return;
    setBusy(true);
    const {error} = await db.from("humanlink_job_applications").update({status,updated_at:new Date().toISOString()}).eq("id",active.id);
    setBusy(false);
    if(error) return toast.error(error.message);
    toast.success("Application moved to "+(stageLabels[status] ?? status));
    await load(); await loadDetail(active.id);
  };

  const sendMessage = async (e:React.FormEvent) => {
    e.preventDefault();
    if(!active || !userId || !message.trim()) return;
    setBusy(true);
    const {error} = await db.from("humanlink_application_messages").insert({
      application_id:active.id,sender_user_id:userId,candidate_user_id:active.candidate_user_id,
      employer_user_id:userId,message:message.trim(),
    });
    setBusy(false);
    if(error) return toast.error(error.message);
    setMessage("");
    const {data} = await db.from("humanlink_application_messages").select("id,sender_user_id,message,created_at").eq("application_id",active.id).order("created_at");
    setMessages(data ?? []);
  };

  const scheduleInterview = async (e:React.FormEvent) => {
    e.preventDefault();
    if(!active || !userId || !interviewDate) return;
    setBusy(true);
    const {error} = await db.from("humanlink_interviews").insert({
      application_id:active.id,candidate_user_id:active.candidate_user_id,employer_user_id:userId,
      scheduled_at:new Date(interviewDate).toISOString(),mode:interviewMode,
      meeting_link:interviewMode==="online" ? meetingLink.trim() || null : null,
      location:interviewMode==="in_person" ? interviewLocation.trim() || null : null,
      duration_minutes:30,
    });
    setBusy(false);
    if(error) return toast.error(error.message);
    toast.success("Interview scheduled");
    await loadDetail(active.id);
  };

  const requestResume = async () => {
    if(!active || !userId) return;
    const {error} = await db.from("humanlink_resume_access_requests").insert({
      application_id:active.id,candidate_user_id:active.candidate_user_id,employer_user_id:userId,status:"requested",
    });
    if(error) return toast.error(error.code==="23505" ? "Resume access has already been requested" : error.message);
    toast.success("Resume access request sent. Candidate approval is required.");
    await loadDetail(active.id);
  };

  const openResume = async () => {
    if(!resumeMeta) return;
    const {data,error} = await supabase.storage.from("humanlink-resumes").createSignedUrl(resumeMeta.storage_path,60);
    if(error) return toast.error(error.message);
    if(data?.signedUrl) window.open(data.signedUrl,"_blank","noopener,noreferrer");
  };

  const uploadResume = async () => {
    if(!userId || !resumeFile) return;
    const allowed = ["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if(!allowed.includes(resumeFile.type) || resumeFile.size > 10*1024*1024) return toast.error("Upload a PDF or Word resume up to 10 MB.");
    setBusy(true);
    const safeName = resumeFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const path = userId+"/"+Date.now()+"-"+safeName;
    const up = await supabase.storage.from("humanlink-resumes").upload(path,resumeFile,{upsert:true,contentType:resumeFile.type});
    if(up.error) {setBusy(false);return toast.error(up.error.message);}
    const {error} = await db.from("humanlink_candidate_resumes").upsert({
      candidate_user_id:userId,storage_path:path,file_name:resumeFile.name,mime_type:resumeFile.type,
      file_size_bytes:resumeFile.size,updated_at:new Date().toISOString(),
    },{onConflict:"candidate_user_id"});
    setBusy(false);
    if(error) return toast.error(error.message);
    setResumeFile(null); setResumeMeta({storage_path:path,file_name:resumeFile.name});
    toast.success("Resume uploaded privately. Recruiters must request your permission.");
  };

  const decideCandidateResume = async (requestId:string, decision:"approved"|"declined"|"revoked") => { const {error}=await db.from("humanlink_resume_access_requests").update({status:decision,decided_at:new Date().toISOString()}).eq("id",requestId); if(error)return toast.error(error.message); setCandidateRequests(prev=>prev.map(r=>r.id===requestId?{...r,status:decision}:r)); toast.success("Resume permission updated"); };

  const decideResume = async (decision:"approved"|"declined"|"revoked") => {
    const request = resumeRequests[0];
    if(!request) return;
    const {error} = await db.from("humanlink_resume_access_requests").update({status:decision,decided_at:new Date().toISOString()}).eq("id",request.id);
    if(error) return toast.error(error.message);
    toast.success("Resume permission updated");
    await loadDetail(request.application_id);
  };

  const candidateTools = <section className="rounded-2xl border bg-card p-5 space-y-4"><div><h2 className="text-lg font-bold">Your candidate documents & permissions</h2><p className="text-xs text-muted-foreground">Your resume stays private until you approve an employer request.</p></div><div className="flex flex-wrap items-center gap-3"><input type="file" accept=".pdf,.doc,.docx" onChange={e=>setResumeFile(e.target.files?.[0] ?? null)} className="max-w-full text-sm"/><Button size="sm" disabled={!resumeFile||busy} onClick={()=>void uploadResume()}>Upload private resume</Button>{candidateResume&&<Badge variant="secondary">Resume on file: {candidateResume.file_name}</Badge>}</div><div className="space-y-2">{candidateRequests.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="text-sm font-semibold">Resume access request</p><p className="text-xs text-muted-foreground">Application {r.application_id.slice(0,8)} · {new Date(r.requested_at).toLocaleDateString()}</p><Badge variant="secondary">{r.status}</Badge></div>{r.status==="requested"&&<div className="flex gap-2"><Button size="sm" onClick={()=>void decideCandidateResume(r.id,"approved")}>Approve</Button><Button size="sm" variant="outline" onClick={()=>void decideCandidateResume(r.id,"declined")}>Decline</Button></div>}{r.status==="approved"&&<Button size="sm" variant="outline" onClick={()=>void decideCandidateResume(r.id,"revoked")}>Revoke access</Button>}</div>)}{!candidateRequests.length&&<p className="text-xs text-muted-foreground">No employers have requested resume access.</p>}</div><div><h3 className="mb-2 text-sm font-semibold">Your job applications</h3>{candidateApplications.map(a=><div key={a.id} className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm"><span>{a.job?.title ?? "Job"} · {a.job?.company_name ?? ""}</span><Badge variant="secondary">{stageLabels[a.status]??a.status}</Badge></div>)}</div></section>;

  if(!hasRecruiterPlan) return <div className="space-y-4">{candidateTools}<section className="rounded-3xl border bg-card p-7 text-center">
    <ShieldCheck className="mx-auto h-9 w-9 text-primary"/><h2 className="mt-3 text-xl font-bold">Recruiter hiring workspace</h2>
    <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">An active HumanLink Talent Search subscription is required to manage applications, contact applicants, schedule interviews and request resumes.</p>
    <Badge className="mt-3">₹3,000 / month</Badge>
  </section></div>;

  return <section className="space-y-5">{candidateTools}
    <div className="grid gap-3 sm:grid-cols-4">
      {[["New",apps.filter(a=>a.status==="submitted").length],["Shortlisted",apps.filter(a=>a.status==="shortlisted").length],["Interviews",apps.filter(a=>a.status==="interview").length],["Hired",apps.filter(a=>a.status==="hired").length]].map(([label,value])=>
        <div key={String(label)} className="rounded-2xl border bg-card p-4"><div className="text-xs text-muted-foreground">{label}</div><div className="text-2xl font-bold">{value}</div></div>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,1fr)]">
      <div className="rounded-2xl border bg-card p-4">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold">Hiring pipeline</h2><p className="text-xs text-muted-foreground">Applications across your job openings</p></div><Button size="sm" variant="outline" onClick={()=>void load()}><RefreshCw className="mr-1 h-4 w-4"/>Refresh</Button></div>
        {loading ? <p className="p-6 text-center text-sm text-muted-foreground">Loading applicants…</p> : apps.length===0 ? <p className="p-8 text-center text-sm text-muted-foreground">No applications yet. Publish a job to start building your pipeline.</p> :
          <div className="space-y-2">{apps.map(a=>{const p=profiles[a.candidate_user_id];return <button key={a.id} onClick={()=>void loadDetail(a.id)} className={"w-full rounded-xl border p-3 text-left transition hover:border-primary "+(selected===a.id?"border-primary bg-primary/5":"")}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-semibold">{p?.headline || p?.profession || "Applicant"}</div><div className="text-xs text-muted-foreground">{a.job?.title ?? "Job"} · {a.job?.company_name ?? ""}</div></div><Badge variant="secondary">{stageLabels[a.status] ?? a.status}</Badge></div>
            <div className="mt-2 text-xs text-muted-foreground">{p?.experience_years ?? 0} years · {p?.location || "Location not provided"}</div>
          </button>})}</div>}
      </div>
      <div className="rounded-2xl border bg-card p-4">
        {!active ? <div className="flex min-h-64 flex-col items-center justify-center text-center text-muted-foreground"><UserRound className="h-8 w-8"/><p className="mt-3 text-sm">Select an applicant to manage their hiring journey.</p></div> :
        <div className="space-y-5">
          <div><div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-bold">{profiles[active.candidate_user_id]?.headline || "Candidate profile"}</h2><p className="text-sm text-muted-foreground">{active.job?.title} · {active.job?.company_name}</p></div><Badge>{stageLabels[active.status] ?? active.status}</Badge></div>
            <p className="mt-3 text-sm">{profiles[active.candidate_user_id]?.profession} · {profiles[active.candidate_user_id]?.experience_years ?? 0} years experience</p>
            <p className="text-xs text-muted-foreground">{profiles[active.candidate_user_id]?.education} · {profiles[active.candidate_user_id]?.location}</p>
            <div className="mt-2 flex flex-wrap gap-1">{(profiles[active.candidate_user_id]?.skills ?? []).map(s=><Badge key={s} variant="secondary">{s}</Badge>)}</div>
            {active.cover_note && <p className="mt-3 rounded-xl bg-muted p-3 text-sm">{active.cover_note}</p>}
          </div>
          <div><label className="mb-2 block text-xs font-semibold">Move candidate through pipeline</label><div className="flex flex-wrap gap-2">{stages.map(s=><Button key={s} size="sm" variant={active.status===s?"default":"outline"} disabled={busy || active.status===s} onClick={()=>void updateStatus(s)}>{stageLabels[s]}</Button>)}</div></div>
          <div className="rounded-xl border p-3">
            <div className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4"/>Resume access</div>
            {resumeRequests[0]?.status==="approved" && resumeMeta ? <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Candidate approved resume sharing · {resumeMeta.file_name}</span><Button size="sm" onClick={()=>void openResume()}>Open resume</Button></div> :
              <div className="mt-2"><p className="text-xs text-muted-foreground">{resumeRequests[0]?.status==="requested"?"Waiting for candidate consent.":resumeRequests[0]?.status==="declined"?"Candidate declined resume sharing.":"Ask the candidate for permission before viewing their resume."}</p>{!resumeRequests.length && <Button className="mt-2" size="sm" variant="outline" onClick={()=>void requestResume()}>Request resume access</Button>}</div>}
          </div>
          <div className="rounded-xl border p-3 space-y-3">
            <div className="flex items-center gap-2 font-semibold"><MessageCircle className="h-4 w-4"/>Candidate conversation</div>
            <div className="max-h-44 space-y-2 overflow-y-auto">{messages.map(m=><div key={m.id} className={"rounded-lg p-2 text-sm "+(m.sender_user_id===userId?"ml-8 bg-primary/10":"mr-8 bg-muted")}><p>{m.message}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(m.created_at).toLocaleString()}</p></div>)}{!messages.length&&<p className="text-xs text-muted-foreground">No messages yet.</p>}</div>
            <form onSubmit={sendMessage} className="flex gap-2"><Input value={message} onChange={e=>setMessage(e.target.value)} placeholder="Write a message…" maxLength={4000}/><Button size="icon" disabled={busy||!message.trim()}><Send className="h-4 w-4"/></Button></form>
          </div>
          <div className="rounded-xl border p-3 space-y-3">
            <div className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4"/>Interview scheduling</div>
            <form onSubmit={scheduleInterview} className="space-y-2">
              <Input type="datetime-local" required value={interviewDate} onChange={e=>setInterviewDate(e.target.value)}/>
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={interviewMode} onChange={e=>setInterviewMode(e.target.value)}><option value="online">Online</option><option value="phone">Phone</option><option value="in_person">In person</option></select>
              {interviewMode==="online"&&<Input value={meetingLink} onChange={e=>setMeetingLink(e.target.value)} placeholder="Meeting link (optional)"/>}
              {interviewMode==="in_person"&&<Input value={interviewLocation} onChange={e=>setInterviewLocation(e.target.value)} placeholder="Interview address"/>}
              <Button size="sm" disabled={busy}><CalendarDays className="mr-2 h-4 w-4"/>Schedule interview</Button>
            </form>
            <div className="space-y-2">{interviews.map(i=><div key={i.id} className="rounded-lg bg-muted p-2 text-xs"><strong>{new Date(i.scheduled_at).toLocaleString()}</strong> · {i.mode} · {i.status}{i.meeting_link&&<div><a className="text-primary underline" href={i.meeting_link} target="_blank" rel="noreferrer">Join meeting</a></div>}</div>)}</div>
          </div>
          <div className="rounded-xl border p-3"><h3 className="mb-2 text-sm font-semibold">Hiring activity</h3>{history.map(h=><p key={h.id} className="text-xs text-muted-foreground">{stageLabels[h.old_status]??"Application"} → {stageLabels[h.new_status]??h.new_status} · {new Date(h.created_at).toLocaleString()}</p>)}{!history.length&&<p className="text-xs text-muted-foreground">No status changes recorded yet.</p>}</div>
        </div>}
      </div>
    </div>
  </section>;
}
