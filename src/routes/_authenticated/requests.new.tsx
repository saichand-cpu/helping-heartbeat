import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles, Loader2, ArrowLeft, ShieldCheck, AlertTriangle, MapPin, CalendarClock, IndianRupee } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerFn } from "@tanstack/react-start";
import { improveRequest } from "@/lib/ai.functions";
import { recommendHelpers } from "@/lib/helper-match.functions";

export const Route = createFileRoute("/_authenticated/requests/new")({
  component: NewRequest,
});

const categories = [
  { value: "education", label: "Education" },
  { value: "medical", label: "Medical support" },
  { value: "food", label: "Food & essentials" },
  { value: "transport", label: "Transport" },
  { value: "technology", label: "Technology" },
  { value: "elder_care", label: "Elder care" },
  { value: "child_care", label: "Child care" },
  { value: "jobs", label: "Jobs & livelihood" },
  { value: "donations", label: "Donations" },
  { value: "emergency", label: "Emergency" },
  { value: "other", label: "Other support" },
] as const;
const urgencies = [
  { value: "low", label: "Whenever possible" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High priority" },
  { value: "emergency", label: "Emergency" },
] as const;
const highRiskCategories = ["medical", "child_care", "elder_care", "donations", "emergency"];

function NewRequest() {
  const navigate = useNavigate();
  const aiImprove = useServerFn(improveRequest);
  const runMatch = useServerFn(recommendHelpers);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("other");
  const [urgency, setUrgency] = useState("normal");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [verificationChecked, setVerificationChecked] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setVerifiedEmail(Boolean(data.user?.email_confirmed_at));
      setVerifiedPhone(Boolean(data.user?.phone_confirmed_at));
      setVerificationChecked(true);
    }).catch(() => {
      if (active) setVerificationChecked(true);
    });
    return () => { active = false; };
  }, []);

  // Prefill from a HUMI suggested action; the user always reviews before posting.
  useEffect(() => {
    const raw = sessionStorage.getItem("humi:prefill:request");
    if (!raw) return;
    sessionStorage.removeItem("humi:prefill:request");
    try {
      const p = JSON.parse(raw) as Partial<Record<"title" | "description" | "category" | "urgency" | "location" | "budget" | "deadline", string>>;
      if (p.title) setTitle(p.title.slice(0, 160));
      if (p.description) setDescription(p.description.slice(0, 5000));
      if (p.category && categories.some((item) => item.value === p.category)) setCategory(p.category);
      if (p.urgency && urgencies.some((item) => item.value === p.urgency)) setUrgency(p.urgency);
      if (p.location) setLocation(p.location.slice(0, 180));
      if (p.budget) setBudget(p.budget.slice(0, 12));
      if (p.deadline && /^\\d{4}-\\d{2}-\\d{2}$/.test(p.deadline)) setDeadline(p.deadline);
      toast.success("HUMI filled a draft for you. Review it before posting.");
    } catch {
      // Ignore invalid session data.
    }
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanLocation = location.trim();
    const numericBudget = budget.trim() ? Number(budget) : null;
    const deadlineDate = deadline ? new Date(deadline) : null;

    if (cleanTitle.length < 5) return toast.error("Add a clear title with at least 5 characters.");
    if (cleanDescription.length < 20) return toast.error("Please describe the help you need in at least 20 characters.");
    if (numericBudget !== null && (!Number.isFinite(numericBudget) || numericBudget < 0 || numericBudget > 100000000)) {
      return toast.error("Enter a valid budget in INR, or leave it blank.");
    }
    if (deadlineDate && (!Number.isFinite(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now())) {
      return toast.error("Choose a deadline in the future.");
    }

    setLoading(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      const user = authData.user;
      if (authError || !user) {
        toast.error("Please sign in again to post a request.");
        return;
      }
      if (!user.email_confirmed_at) {
        toast.error("Please verify your email before posting a help request.");
        return;
      }
      if (highRiskCategories.includes(category) && !user.phone_confirmed_at) {
        toast.error("Phone verification is required for this category. Verify your phone in Settings → Verification.");
        return;
      }
      const { data: inserted, error } = await supabase.from("help_requests").insert({
        requester_id: user.id,
        title: cleanTitle,
        description: cleanDescription,
        location: cleanLocation || null,
        category: category as never,
        urgency: urgency as never,
        budget: numericBudget,
        deadline: deadlineDate ? deadlineDate.toISOString() : null,
      }).select("id").single();

      if (error) {
        toast.error(error.message || "Your request could not be posted. Please try again.");
        return;
      }
      toast.success("Your help request is now live.");
      if (inserted?.id) {
        void runMatch({ data: { requestId: inserted.id } }).catch(() => undefined);
        navigate({ to: "/requests/$requestId", params: { requestId: inserted.id } });
      } else {
        navigate({ to: "/requests" });
      }
    } catch {
      toast.error("Something went wrong while posting. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAI = async () => {
    if (description.trim().length < 20) return toast.error("Write a little more about the help you need first.");
    setAiLoading(true);
    try {
      const out = await aiImprove({ data: { description: description.trim() } });
      if (out.title) setTitle(out.title.slice(0, 160));
      if (out.description) setDescription(out.description.slice(0, 5000));
      if (out.category && categories.some((item) => item.value === out.category)) setCategory(out.category);
      if (out.urgency && urgencies.some((item) => item.value === out.urgency)) setUrgency(out.urgency);
      toast.success("Draft improved. Please review the details before posting.");
    } catch {
      toast.error("HUMI is busy right now. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const phoneRequired = highRiskCategories.includes(category);

  return (
    <div className="max-w-3xl mx-auto pb-24 lg:pb-6">
      <Link to="/requests" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to requests
      </Link>

      <div className="rounded-3xl bg-card border border-border p-6 md:p-8 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">HumanLink community</p>
            <h1 className="text-3xl font-bold mt-2">Ask for <span className="text-primary">help</span></h1>
            <p className="text-sm text-muted-foreground mt-1">Share what you need. We’ll help connect you with people and organisations who can respond.</p>
          </div>
          <div className="hidden sm:grid h-12 w-12 rounded-2xl bg-primary/10 text-primary place-items-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm">
          <div className="flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Share safely</p>
              <p className="text-muted-foreground mt-1">Use a city or neighbourhood, not your exact home address. Never post OTPs, UPI PINs, passwords, bank details or identity documents. Keep sensitive details in private, trusted channels.</p>
            </div>
          </div>
        </div>

        {verificationChecked && !verifiedEmail && (
          <div className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm flex gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <span>Verify your email address before posting a request.</span>
          </div>
        )}
        {verificationChecked && phoneRequired && !verifiedPhone && (
          <div className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm flex gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <span>This category needs phone verification to help protect the community. Visit Settings → Verification.</span>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="title">What do you need?</Label>
              <span className="text-xs text-muted-foreground tabular-nums">{title.length}/160</span>
            </div>
            <Input id="title" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Need a wheelchair for my father" required />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="desc">Tell us a little more</Label>
              <Button type="button" size="sm" variant="outline" onClick={handleAI} disabled={aiLoading || description.trim().length < 20}>
                {aiLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Sparkles className="h-3 w-3 mr-1 text-primary" />}
                Improve with AI
              </Button>
            </div>
            <Textarea id="desc" rows={6} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what would help, who it is for, and any important context. Avoid sharing private documents or financial credentials." required />
            <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">{description.length}/5000</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>How urgent is it?</Label>
              <Select value={urgency} onValueChange={setUrgency}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{urgencies.map((u) => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="loc" className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Location (optional)</Label>
              <Input id="loc" className="mt-1" value={location} maxLength={160} onChange={(e) => setLocation(e.target.value)}
                placeholder="City or neighbourhood" />
              <p className="mt-1 text-xs text-muted-foreground">A broad location helps nearby helpers find you.</p>
            </div>
            <div>
              <Label htmlFor="budget" className="flex items-center gap-1.5"><IndianRupee className="h-3.5 w-3.5" /> Estimated budget (optional)</Label>
              <Input id="budget" className="mt-1" type="number" min="0" max="100000000" step="1" inputMode="numeric"
                value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Amount in INR" />
              <p className="mt-1 text-xs text-muted-foreground">Only add an amount if it is relevant. No payment is collected here.</p>
            </div>
          </div>

          <div>
            <Label htmlFor="deadline" className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> When do you need it? (optional)</Label>
            <Input id="deadline" className="mt-1" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={loading || !verificationChecked || !verifiedEmail || (phoneRequired && !verifiedPhone)}
              className="w-full h-11 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Posting request…</> : "Post help request"}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">Your request will be visible to signed-in HumanLink members.</p>
          </div>
        </form>
      </div>
    </div>
  );
}
