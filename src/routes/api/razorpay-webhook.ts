import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase server configuration missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function verifySignature(raw: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  if (expected.length !== signature.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export const Route = createFileRoute("/api/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        if (!secret) return Response.json({ error: "Webhook not configured" }, { status: 503 });

        const raw = await request.text();
        const signature = request.headers.get("x-razorpay-signature") ?? "";
        if (!signature || !verifySignature(raw, signature, secret)) {
          return Response.json({ error: "Invalid signature" }, { status: 401 });
        }

        let payload: any;
        try { payload = JSON.parse(raw); }
        catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }

        const event = String(payload?.event ?? "");
        const entity = payload?.payload?.subscription?.entity;
        const subscriptionId = entity?.id as string | undefined;
        if (!subscriptionId) return Response.json({ ok: true, ignored: true });

        const supported = [
          "subscription.authenticated",
          "subscription.activated",
          "subscription.charged",
          "subscription.resumed",
          "subscription.cancelled",
          "subscription.halted",
          "subscription.completed",
        ];
        if (!supported.includes(event)) return Response.json({ ok: true, ignored: true });

        try {
          const supabase = adminClient();
          const { data: sub, error: lookupError } = await supabase
            .from("subscriptions")
            .select("id, user_id, tier, status")
            .eq("razorpay_subscription_id", subscriptionId)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (!sub) return Response.json({ ok: true, ignored: true });

          const currentStart = entity?.current_start
            ? new Date(entity.current_start * 1000).toISOString()
            : null;
          const currentEnd = entity?.current_end
            ? new Date(entity.current_end * 1000).toISOString()
            : null;

          if (event === "subscription.authenticated") {
            // Authorization alone is not proof of a successful subscription charge.
            const update: Record<string, unknown> = { status: "authenticated" };
            if (currentStart) update.current_period_start = currentStart;
            if (currentEnd) {
              update.current_period_end = currentEnd;
              update.expires_at = currentEnd;
            }
            const { error } = await supabase.from("subscriptions").update(update).eq("id", sub.id);
            if (error) throw error;
          } else if (["subscription.activated", "subscription.charged", "subscription.resumed"].includes(event)) {
            const update: Record<string, unknown> = { status: "active", cancel_at_period_end: false };
            if (currentStart) update.current_period_start = currentStart;
            if (currentEnd) {
              update.current_period_end = currentEnd;
              update.expires_at = currentEnd;
            }

            const { error: activateError } = await supabase
              .from("subscriptions")
              .update(update)
              .eq("id", sub.id);
            if (activateError) throw activateError;

            const { error: supersedeError } = await supabase
              .from("subscriptions")
              .update({ status: "superseded" })
              .eq("user_id", sub.user_id)
              .eq("status", "active")
              .neq("id", sub.id);
            if (supersedeError) throw supersedeError;

            const { error: profileError } = await supabase
              .from("profiles")
              .update({ premium_tier: sub.tier })
              .eq("id", sub.user_id);
            if (profileError) throw profileError;
          } else {
            const { error: cancelError } = await supabase
              .from("subscriptions")
              .update({
                status: event === "subscription.completed" ? "expired" : "cancelled",
                cancel_at_period_end: false,
                cancelled_at: new Date().toISOString(),
                ...(currentEnd ? { current_period_end: currentEnd, expires_at: currentEnd } : {}),
              })
              .eq("id", sub.id);
            if (cancelError) throw cancelError;

            // Restore another active subscription only if it is still within its paid period.
            const { data: remaining, error: remainingError } = await supabase
              .from("subscriptions")
              .select("tier")
              .eq("user_id", sub.user_id)
              .eq("status", "active")
              .gt("expires_at", new Date().toISOString())
              .order("expires_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            if (remainingError) throw remainingError;

            const { error: profileError } = await supabase
              .from("profiles")
              .update({ premium_tier: remaining?.tier ?? "free" })
              .eq("id", sub.user_id);
            if (profileError) throw profileError;
          }

          return Response.json({ ok: true });
        } catch (error) {
          console.error("[razorpay-webhook] event processing failed", event, error);
          // A non-2xx response lets Razorpay retry transient database failures.
          return Response.json({ error: "Webhook processing failed" }, { status: 500 });
        }
      },
    },
  },
});
