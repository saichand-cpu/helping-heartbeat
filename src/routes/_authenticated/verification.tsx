import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgeCheck, Building2, FileCheck2, ShieldCheck, Upload, ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/verification")({
  head: () => ({
    meta: [
      { title: "Organization verification — HumanLink" },
      { name: "description", content: "Submit NGO or business registration details for HumanLink verification." },
    ],
  }),
  component: OrganizationVerificationPage,
});

type RequestRow = {
  id: string;
  kind: string;
  status: string;
  organization_name: string | null;
  admin_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
};

function OrganizationVerificationPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [current, setCurrent] = useState<RequestRow | null>(null);
  const [verified, setVerified] = useState(false);
  const [kind, setKind] = useState("ngo");
  const [organizationName, setOrganizationName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [country, setCountry] = useState("India");
  const [notes, setNotes] = useState("");
  const [document, setDocument] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;
      if (!auth.user) {
        setLoading(false);
        return;
      }
      setUserId(auth.user.id);
      const [profile, request] = await Promise.all([
        supabase.from("profiles").select("verified").eq("id", auth.user.id).maybeSingle(),
        supabase.from("verification_requests").select("id,kind,status,organization_name,admin_notes,created_at,reviewed_at")
          .eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (!active) return;
      setVerified(Boolean(profile.data?.verified));
      setCurrent(request.data as RequestRow | null);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId) return toast.error("Please sign in to submit verification.");
    if (organizationName.trim().length < 2) return toast.error("Enter the registered organization name.");
    if (registrationNumber.trim().length < 3) return toast.error("Enter the registration number, CIN, or applicable NGO identifier.");
    if (contactName.trim().length < 2) return toast.error("Enter the authorized contact person's name.");
    if (!/^[+0-9()\s-]{8,20}$/.test(contactPhone.trim())) return toast.error("Enter a valid contact phone number.");
    if (!document) return toast.error("Upload the registration certificate or supporting document.");
    if (document.size > 8 * 1024 * 1024) return toast.error("The document must be 8 MB or smaller.");
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(document.type)) {
      return toast.error("Upload a PDF, JPG, PNG, or WEBP document.");
    }
    if (current?.status === "pending") return toast.error("You already have a pending verification request.");

    setSubmitting(true);
    let uploadedPath: string | null = null;
    try {
      const safeName = document.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
      uploadedPath = userId + "/" + crypto.randomUUID() + "-" + safeName;
      const { error: uploadError } = await supabase.storage.from("verification-documents")
        .upload(uploadedPath, document, { contentType: document.type, cacheControl: "3600", upsert: false });
      if (uploadError) throw uploadError;

      const { data, error } = await supabase.from("verification_requests").insert({
        user_id: userId,
        kind,
        status: "pending",
        organization_name: organizationName.trim(),
        registration_number: registrationNumber.trim(),
        website_url: website.trim() || null,
        contact_name: contactName.trim(),
        contact_phone: contactPhone.trim(),
        country: country.trim() || "India",
        document_url: uploadedPath,
        notes: notes.trim() || null,
      }).select("id,kind,status,organization_name,admin_notes,created_at,reviewed_at").single();
      if (error) throw error;
      setCurrent(data as RequestRow);
      setDocument(null);
      toast.success("Verification submitted. Your documents are stored privately.");
    } catch (error) {
      if (uploadedPath) {
        await supabase.storage.from("verification-documents").remove([uploadedPath]).catch(() => undefined);
      }
      toast.error(error instanceof Error ? error.message : "Could not submit verification.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-3xl p-6 text-sm text-muted-foreground">Loading verification status…</div>;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 pb-28 space-y-6">
      <Link to="/settings" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to settings
      </Link>
      <header className="space-y-2">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ShieldCheck className="h-6 w-6" /></div>
        <h1 className="text-3xl font-bold tracking-tight">Organization verification</h1>
        <p className="text-sm text-muted-foreground">Verify an NGO or business profile by submitting registration details and evidence. HumanLink reviews every submission before the verified badge is granted.</p>
      </header>

      {verified && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex items-center gap-3">
          <BadgeCheck className="h-6 w-6 text-emerald-600" />
          <div><div className="font-semibold">This profile is verified</div><p className="text-sm text-muted-foreground">Your organization has a verified status on HumanLink.</p></div>
        </div>
      )}

      {current && (
        <section className="rounded-2xl border border-border bg-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Latest submission</h2>
            <Badge variant={current.status === "approved" ? "default" : current.status === "rejected" ? "destructive" : "outline"}>{current.status}</Badge>
          </div>
          <p className="text-sm">{current.organization_name || "Organization"} · {current.kind.toUpperCase()}</p>
          <p className="text-xs text-muted-foreground">Submitted {new Date(current.created_at).toLocaleString()}</p>
          {current.admin_notes && <p className="rounded-xl bg-muted p-3 text-sm">Reviewer note: {current.admin_notes}</p>}
          {current.status === "pending" && <p className="text-sm text-muted-foreground">Your request is awaiting review. You can return here to check its status.</p>}
        </section>
      )}

      {!verified && current?.status !== "pending" && (
        <form onSubmit={submit} className="rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-soft space-y-5">
          <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">Organization details</h2></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Organization type</Label>
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ngo">NGO / Non-profit</SelectItem>
                  <SelectItem value="business">Business / Company</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Registered organization name *</Label><Input required value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} maxLength={180} placeholder="Legal registered name" /></div>
            <div className="space-y-2"><Label>Registration number / CIN *</Label><Input required value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} maxLength={100} placeholder="Registration / CIN / NGO Darpan ID" /></div>
            <div className="space-y-2"><Label>Website (optional)</Label><Input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={250} placeholder="https://example.org" /></div>
            <div className="space-y-2"><Label>Authorized contact name *</Label><Input required value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={120} /></div>
            <div className="space-y-2"><Label>Contact phone *</Label><Input required type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} maxLength={20} /></div>
            <div className="space-y-2"><Label>Country</Label><Input value={country} onChange={(e) => setCountry(e.target.value)} maxLength={80} /></div>
          </div>
          <div className="space-y-2">
            <Label>Registration evidence *</Label>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-border p-4 hover:bg-muted/40">
              <Upload className="h-5 w-5 text-primary" />
              <span className="min-w-0 flex-1 text-sm">{document ? document.name : "Choose registration certificate (PDF/JPG/PNG/WEBP, max 8 MB)"}</span>
              <input className="sr-only" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setDocument(e.target.files?.[0] ?? null)} />
            </label>
            <p className="text-xs text-muted-foreground">Documents are stored in a private bucket and only the submitting organization and authorized reviewers can access them.</p>
          </div>
          <div className="space-y-2"><Label>Additional information (optional)</Label><Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="Describe your organization's work and the services you provide." /></div>
          <Button type="submit" disabled={submitting || !userId} className="w-full sm:w-auto">
            {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting securely…</> : <><FileCheck2 className="mr-2 h-4 w-4" /> Submit for review</>}
          </Button>
        </form>
      )}
    </main>
  );
}
