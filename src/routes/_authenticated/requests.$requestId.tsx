import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  ArrowLeft, MapPin, Clock, AlertTriangle, Heart, PhoneCall, Phone, Send, CheckCircle2, XCircle,
  GraduationCap, Stethoscope, Utensils, Car, Laptop, Users, Baby, Briefcase, Gift, Siren,
  Award, ShieldCheck, UserRound, Star, Loader2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { LeafletMap, useGeocodedPins } from "@/components/site/LeafletMap";
import { CallOverlay } from "@/components/site/CallOverlay";
import { useWebRTC } from "@/hooks/use-webrtc";
import { usePresence } from "@/hooks/use-presence";
import { VerifiedBadge } from "@/components/site/VerifiedBadge";
import { pinKindFor } from "@/lib/org-types";
import { resolveMediaUrl } from "@/lib/upload";
import { Thread, type Conversation } from "./messages";
import { RecommendedHelpers } from "@/components/site/RecommendedHelpers";

export const Route = createFileRoute("/_authenticated/requests/$requestId")({
  component: RequestDetailsPage,
  head: () => ({
    meta: [
      { title: "Request Details — HumanLink" },
      { name: "description", content: "Full request details, requester profile, and instant chat." },
      { property: "og:title", content: "Request Details — HumanLink" },
      { property: "og:description", content: "Full request details, requester profile, and instant chat." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Request = {
  id: string;
  title: string;
  description: string;
  category: string;
  urgency: string;
  location: string | null;
  status: string;
  created_at: string;
  requester_id: string;
  helper_id: string | null;
  image_url: string | null;
  budget: number | null;
  deadline: string | null;
};

type OwnerProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  karma_points: number | null;
  verified: boolean | null;
  premium_tier: string | null;
  profession: string | null;
  account_type: string | null;
  org_type: string | null;
  last_seen_at: string | null;
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  education: GraduationCap, medical: Stethoscope, food: Utensils, transport: Car,
  technology: Laptop, elder_care: Users, child_care: Baby, jobs: Briefcase,
  donations: Gift, emergency: Siren, other: Heart,
};

const URGENCY_STYLE: Record<string, string> = {
  low: "bg-muted text-muted-foreground",
  normal: "bg-accent text-accent-foreground",
  high: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  emergency: "bg-destructive/15 text-destructive",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function relativeSeen(iso?: string | null) {
  if (!iso) return "Offline";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Active just now";
  if (m < 60) return `Last seen ${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Last seen ${h}h ago`;
  const d = Math.floor(h / 24);
  return `Last seen ${d}d ago`;
}

function RequestDetailsPage() {
  const { requestId } = Route.useParams();
  const navigate = useNavigate();
  const [me, setMe] = useState<string | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  const [owner, setOwner] = useState<OwnerProfile | null>(null);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [reviews, setReviews] = useState(0);
  const [phone, setPhone] = useState<string | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [chatReady, setChatReady] = useState(false);

  const rtc = useWebRTC(me);
  const presence = usePresence(me);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setMe(data.user?.id ?? null));
  }, []);

  // Load request + owner
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setNotFound(false);
    (async () => {
      const { data: req, error } = await supabase
        .from("help_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();
      if (!alive) return;
      if (error || !req) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const r = req as Request;
      setRequest(r);

      const [{ data: prof }, { data: contact }, { count: fCount }, { count: gCount }, { count: rCount }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, avatar_url, bio, karma_points, verified, premium_tier, profession, account_type, org_type, last_seen_at")
          .eq("id", r.requester_id)
          .maybeSingle(),
        supabase.from("profile_contacts").select("phone").eq("user_id", r.requester_id).maybeSingle(),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("followed_id", r.requester_id),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", r.requester_id),
        supabase.from("reviews").select("*", { count: "exact", head: true }).eq("reviewee_id", r.requester_id),
      ]);
      if (!alive) return;
      setOwner((prof as OwnerProfile | null) ?? null);
      setPhone((contact as { phone?: string | null } | null)?.phone ?? null);
      setFollowers(fCount ?? 0);
      setFollowing(gCount ?? 0);
      setReviews(rCount ?? 0);

      if (r.image_url) {
        resolveMediaUrl(r.image_url).then((u) => { if (alive) setImgUrl(u); });
      } else {
        setImgUrl(null);
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [requestId]);

  // Find-or-create conversation with owner (skip if viewing own request)
  const findOrCreate = useCallback(async (meId: string, targetId: string) => {
    const pairFilter = `and(participant_one_id.eq.${meId},participant_two_id.eq.${targetId}),and(participant_one_id.eq.${targetId},participant_two_id.eq.${meId})`;
    const { data: existing } = await supabase
      .from("conversations").select("*").or(pairFilter).maybeSingle();
    if (existing) return existing as { id: string };
    const [participant_one_id, participant_two_id] = [meId, targetId].sort();
    const { data: created, error } = await supabase
      .from("conversations")
      .insert({ participant_one_id, participant_two_id })
      .select("*").single();
    if (!error && created) return created as { id: string };
    if (error?.code === "23505") {
      const { data: raced } = await supabase
        .from("conversations").select("*").or(pairFilter).maybeSingle();
      return raced as { id: string } | null;
    }
    throw error ?? new Error("Conversation create failed");
  }, []);

  useEffect(() => {
    if (!me || !request?.requester_id) return;
    if (me === request.requester_id) { setChatReady(false); return; }
    let alive = true;
    (async () => {
      try {
        const conv = await findOrCreate(me, request.requester_id);
        if (!alive || !conv) return;
        setConversationId(conv.id);
        setChatReady(true);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not open chat");
      }
    })();
    return () => { alive = false; };
  }, [me, request?.requester_id, findOrCreate]);

  useEffect(() => { rtc.listenTo(owner?.id ?? null); }, [owner?.id, rtc]);

  const other = useMemo<Conversation | null>(() => {
    if (!owner || !UUID_RE.test(owner.id)) return null;
    return {
      conversation_id: conversationId,
      other_id: owner.id,
      last: "",
      time: new Date().toISOString(),
      full_name: owner.full_name,
      avatar_url: owner.avatar_url,
      profession: owner.profession,
      unread: 0,
    };
  }, [owner, conversationId]);

  const kind = pinKindFor(owner?.account_type, owner?.org_type);
  const pins = useGeocodedPins(
    request?.location ? [{ id: request.id, location: request.location, label: request.title, kind }] : [],
  );

  const Icon = request ? (CATEGORY_ICONS[request.category] ?? Heart) : Heart;
  const isOwn = !!me && !!request && me === request.requester_id;
  const online = presence.isOnline(owner?.id);
  const username = owner?.full_name ? "@" + owner.full_name.toLowerCase().replace(/\s+/g, "") : "@user";

  if (notFound) {
    return (
      <div className="rounded-3xl bg-card border border-border p-10 text-center space-y-3">
        <AlertTriangle className="h-8 w-8 mx-auto text-destructive" />
        <h1 className="text-xl font-semibold">Request not found</h1>
        <p className="text-sm text-muted-foreground">It may have been removed or fulfilled.</p>
        <Link to="/requests"><Button variant="outline">Back to requests</Button></Link>
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-6 space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/requests" })}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <h1 className="text-lg font-bold text-primary">Request Details</h1>
      </div>

      {request && isOwn && (
        <RecommendedHelpers
          requestId={request.id}
          requesterId={request.requester_id}
          currentUserId={me}
        />
      )}

      {request && me && <OfferPanel request={request} currentUserId={me} isOwner={isOwn} onRequestChange={(status, helperId) => setRequest((current) => current ? { ...current, status, helper_id: helperId } as Request : current)} />}\n\n      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">

        {/* Request info */}
        <motion.section
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-card border border-border p-6 shadow-soft space-y-5"
        >
          {loading || !request ? (
            <div className="space-y-3">
              <Skeleton className="h-11 w-11 rounded-xl" />
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-accent grid place-items-center text-primary">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">
                      {request.category?.replace("_", " ")}
                    </div>
                    <h2 className="text-2xl font-bold leading-tight">{request.title}</h2>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge className={URGENCY_STYLE[request.urgency] + " border-0"}>
                    {request.urgency === "emergency" && <AlertTriangle className="h-3 w-3 mr-1" />}
                    {request.urgency}
                  </Badge>
                  <Badge variant="outline" className="capitalize">{request.status}</Badge>
                </div>
              </div>

              <p className="text-sm leading-relaxed whitespace-pre-wrap">{request.description}</p>

              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl border border-border p-3 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary shrink-0" />
                  <span className="truncate">{request.location || "Anywhere"}</span>
                </div>
                <div className="rounded-2xl border border-border p-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary shrink-0" />
                  <span>Posted {new Date(request.created_at).toLocaleString()}</span>
                </div>
                {request.deadline && (
                  <div className="rounded-2xl border border-border p-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    <span>Needed by {new Date(request.deadline).toLocaleDateString()}</span>
                  </div>
                )}
                {typeof request.budget === "number" && request.budget > 0 && (
                  <div className="rounded-2xl border border-border p-3 flex items-center gap-2">
                    <Gift className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Budget ₹{request.budget}</span>
                  </div>
                )}
              </div>

              {imgUrl && (
                <a href={imgUrl} target="_blank" rel="noreferrer" className="block">
                  <img src={imgUrl} alt={request.title} className="w-full rounded-2xl object-cover max-h-[420px]" />
                </a>
              )}

              {request.location && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold">Location</h3>
                  </div>
                  {pins?.length ? (
                    <LeafletMap pins={pins} height={220} />
                  ) : (
                    <div className="h-[220px] rounded-2xl border border-border bg-muted grid place-items-center text-xs text-muted-foreground animate-pulse">
                      Locating…
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </motion.section>

        {/* Owner profile + chat */}
        <aside className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-card border border-border p-5 shadow-soft"
          >
            {loading || !owner ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-16 w-16 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <Link
                    to="/profile/$userId" params={{ userId: owner.id }}
                    className="relative h-16 w-16 rounded-full bg-primary grid place-items-center text-primary-foreground text-xl font-bold overflow-hidden shrink-0 hover:ring-2 hover:ring-primary/60 transition"
                  >
                    {owner.avatar_url
                      ? <img src={owner.avatar_url} alt="" className="h-full w-full object-cover" />
                      : (owner.full_name || "U").charAt(0).toUpperCase()}
                    {online && (
                      <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-background" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold truncate">{owner.full_name || "User"}</span>
                      {owner.verified && <VerifiedBadge tier={owner.premium_tier} />}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{username}</div>
                    <div className={"text-[11px] mt-0.5 flex items-center gap-1 " + (online ? "text-emerald-500" : "text-muted-foreground")}>
                      <span className={"h-1.5 w-1.5 rounded-full " + (online ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/50")} />
                      {online ? "Online" : relativeSeen(owner.last_seen_at)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                  <Stat icon={<Award className="h-3.5 w-3.5" />} label="Karma" value={owner.karma_points ?? 0} />
                  <Stat icon={<UserRound className="h-3.5 w-3.5" />} label="Followers" value={followers} />
                  <Stat icon={<ShieldCheck className="h-3.5 w-3.5" />} label="Following" value={following} />
                  <Stat icon={<Star className="h-3.5 w-3.5" />} label="Reviews" value={reviews} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link to="/profile/$userId" params={{ userId: owner.id }} className="col-span-2">
                    <Button variant="outline" className="w-full">View Full Profile</Button>
                  </Link>
                  <Button
                    onClick={() => rtc.startCall(owner.id).catch((e) => toast.error(e instanceof Error ? e.message : "Call failed"))}
                    disabled={isOwn}
                    className="bg-primary text-primary-foreground shadow-sm"
                    size="sm"
                  >
                    <PhoneCall className="h-4 w-4 mr-1" /> Call
                  </Button>
                  {phone ? (
                    <Button asChild variant="outline" size="sm" className="border-border text-foreground hover:bg-accent">
                      <a href={`tel:${phone}`}><Phone className="h-4 w-4 mr-1" /> {phone}</a>
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" disabled title="Phone hidden by privacy settings">
                      <Phone className="h-4 w-4 mr-1" /> Private
                    </Button>
                  )}
                </div>
              </>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-card border border-border shadow-soft overflow-hidden h-[560px] flex flex-col"
          >
            {isOwn ? (
              <div className="flex-1 grid place-items-center text-sm text-muted-foreground p-6 text-center">
                <div>
                  <Heart className="h-8 w-8 mx-auto mb-2 text-primary/60" />
                  This is your request. Helpers who reach out will appear in your Messages.
                </div>
              </div>
            ) : !me || !other || !chatReady ? (
              <div className="flex-1 grid place-items-center text-sm text-muted-foreground p-6 text-center">
                <div className="space-y-2">
                  <Loader2 className="h-6 w-6 mx-auto text-primary animate-spin" />
                  <p>Opening chat…</p>
                </div>
              </div>
            ) : (
              <Thread
                me={me}
                other={other}
                onBack={() => navigate({ to: "/requests" })}
                onStartCall={() => rtc.startCall(other.other_id)}
                isPeerOnline={online}
              />
            )}
          </motion.div>
        </aside>
      </div>

      <CallOverlay
        status={rtc.status}
        peerName={owner?.full_name ?? null}
        peerAvatar={owner?.avatar_url ?? null}
        muted={rtc.muted}
        onAccept={() => rtc.acceptCall().catch((e) => toast.error(e instanceof Error ? e.message : "Mic denied"))}
        onDecline={rtc.declineCall}
        onHangup={rtc.hangup}
        onToggleMute={rtc.toggleMute}
      />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card/50 p-2">
      <div className="flex items-center justify-center text-primary">{icon}</div>
      <div className="text-sm font-bold mt-0.5">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}


type HelpOffer = {
  id: string;
  helper_id: string;
  message: string | null;
  status: "pending" | "accepted" | "declined" | "withdrawn";
  created_at: string;
  helper?: { full_name: string | null; avatar_url: string | null; verified: boolean | null } | null;
};

function OfferPanel({
  request,
  currentUserId,
  isOwner,
  onRequestChange,
}: {
  request: Request;
  currentUserId: string;
  isOwner: boolean;
  onRequestChange: (status: string, helperId: string | null) => void;
}) {
  const [offers, setOffers] = useState<HelpOffer[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const isOpen = request.status === "open";

  const loadOffers = useCallback(async () => {
    if (!isOwner) { setLoadingOffers(false); return; }
    setLoadingOffers(true);
    const { data, error } = await supabase
      .from("request_offers")
      .select("id, helper_id, message, status, created_at")
      .eq("request_id", request.id)
      .order("created_at", { ascending: false });
    if (error) {
      toast.error("Could not load offers");
      setLoadingOffers(false);
      return;
    }
    const rows = (data ?? []) as HelpOffer[];
    const helperIds = [...new Set(rows.map((offer) => offer.helper_id))];
    const { data: profiles } = helperIds.length
      ? await supabase.from("profiles").select("id, full_name, avatar_url, verified").in("id", helperIds)
      : { data: [] as { id: string; full_name: string | null; avatar_url: string | null; verified: boolean | null }[] };
    const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    setOffers(rows.map((offer) => ({ ...offer, helper: byId.get(offer.helper_id) ?? null })));
    setLoadingOffers(false);
  }, [isOwner, request.id]);

  useEffect(() => { void loadOffers(); }, [loadOffers]);

  const submitOffer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOpen || currentUserId === request.requester_id) return;
    setBusy(true);
    const { error } = await supabase.from("request_offers").insert({
      request_id: request.id,
      helper_id: currentUserId,
      message: message.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "You have already offered help on this request." : error.message || "Could not send your offer");
      return;
    }
    setMessage("");
    toast.success("Your offer has been sent to the requester.");
  };

  const respond = async (offer: HelpOffer, decision: "accepted" | "declined") => {
    if (!isOwner || offer.status !== "pending" || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("respond_to_help_offer", {
      p_offer_id: offer.id,
      p_decision: decision,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not update this offer");
      return;
    }
    if (decision === "accepted") {
      onRequestChange("accepted", offer.helper_id);
      toast.success("Helper accepted. You can now coordinate in chat.");
    } else {
      toast.success("Offer declined");
    }
    await loadOffers();
  };

  const completeRequest = async () => {
    if (busy || request.status !== "accepted") return;
    setBusy(true);
    const { data, error } = await supabase
      .from("help_requests")
      .update({ status: "completed" })
      .eq("id", request.id)
      .eq("requester_id", currentUserId)
      .eq("status", "accepted")
      .select("id")
      .maybeSingle();
    setBusy(false);
    if (error || !data) {
      toast.error("Could not complete this request. Refresh and try again.");
      return;
    }
    onRequestChange("completed", request.helper_id ?? null);
    toast.success("Request marked as completed. Thank you for helping humanity.");
  };

  return (
    <section className="rounded-3xl bg-card border border-border p-5 shadow-soft space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg">{isOwner ? "People offering help" : "Offer to help"}</h2>
          <p className="text-xs text-muted-foreground">
            {isOwner ? "Review offers and choose a helper." : "Send a short message explaining how you can help."}
          </p>
        </div>
        {isOwner && <Badge variant="outline">{offers.length} {offers.length === 1 ? "offer" : "offers"}</Badge>}
      </div>

      {!isOwner && isOpen && currentUserId !== request.requester_id && (
        <form onSubmit={submitOffer} className="space-y-3">
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Tell the requester how you can help (max 500 characters)…"
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{message.length}/500</span>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Send offer
            </Button>
          </div>
        </form>
      )}

      {!isOwner && !isOpen && (
        <p className="text-sm text-muted-foreground">This request is no longer accepting new offers.</p>
      )}

      {isOwner && loadingOffers && <Skeleton className="h-20 w-full rounded-xl" />}
      {isOwner && !loadingOffers && offers.length === 0 && (
        <p className="text-sm text-muted-foreground rounded-xl bg-muted/50 p-4">No offers yet. Helpers who respond will appear here.</p>
      )}
      {isOwner && offers.map((offer) => (
        <div key={offer.id} className="rounded-2xl border border-border p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-accent overflow-hidden grid place-items-center text-primary font-semibold">
              {offer.helper?.avatar_url
                ? <img src={offer.helper.avatar_url} alt="" className="h-full w-full object-cover" />
                : (offer.helper?.full_name || "H").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-sm">{offer.helper?.full_name || "HumanLink member"}</div>
              <div className="text-xs text-muted-foreground">{new Date(offer.created_at).toLocaleString()}</div>
            </div>
            <Badge variant="outline" className="capitalize">{offer.status}</Badge>
          </div>
          {offer.message && <p className="text-sm whitespace-pre-wrap">{offer.message}</p>}
          {offer.status === "pending" && isOpen && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={() => void respond(offer, "accepted")}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Accept helper
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void respond(offer, "declined")}>
                <XCircle className="h-4 w-4 mr-1" /> Decline
              </Button>
            </div>
          )}
        </div>
      ))}

      {!isOwner && request.status === "accepted" && request.helper_id === currentUserId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <div>
            <p className="text-sm font-medium">Have you delivered the help?</p>
            <p className="text-xs text-muted-foreground">Confirm delivery and HumanLink will automatically close this request.</p>
          </div>
          <Button size="sm" disabled={busy} onClick={async () => {
            setBusy(true);
            const { data, error } = await supabase.rpc("complete_help_request", { p_request_id: request.id });
            setBusy(false);
            if (error || data !== true) {
              toast.error(error?.message || "Could not confirm delivery. Please refresh and try again.");
              return;
            }
            onRequestChange("completed", currentUserId);
            toast.success("Help confirmed. This request is now marked completed.");
          }}>
            {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
            Confirm help delivered
          </Button>
        </div>
      )}

      {isOwner && request.status === "accepted" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent/50 p-3">
          <p className="text-sm">Once the helper confirms delivery, this request closes automatically. You can also confirm that you are satisfied.</p>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void completeRequest()}>Confirm satisfied</Button>
        </div>
      )}
    </section>
  );
}
