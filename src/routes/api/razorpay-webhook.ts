import { createFileRoute } from "@tanstack/react-router";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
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

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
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

        const payloadHash = sha256(raw);
        const eventId = request.headers.get("x-razorpay-event-id")?.trim() || payloadHash;

        let supabase: ReturnType<typeof adminClient>;
        try {
          supabase = adminClient();
          const { data: shouldProcess, error: claimError } = await supabase.rpc("claim_razorpay_webhook_event", {
            _event_id: eventId,
            _event_name: event,
            _subscription_id: subscriptionId,
            _payload_hash: payloadHash,
          });
          if (claimError) throw claimError;
          if (shouldProcess !== true) return Response.json({ ok: true, duplicate: true });
        } catch (error) {
          console.error("[razorpay-webhook] event claim failed", event, error);
          return Response.json({ error: "Webhook event could not be claimed" }, { status: 500 });
        }

        try {
          const { data: sub, error: lookupError } = await supabase
            .from("subscriptions")
            .select("id, user_id, tier, status, plan_id, plan_name")
            .eq("razorpay_subscription_id", subscriptionId)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (!sub) {
            const { error } = await supabase.from("razorpay_webhook_events")
              .update({ status: "processed", processed_at: new Date().toISOString(), last_error: null })
              .eq("event_id", eventId);
            if (error) throw error;
            return Response.json({ ok: true, ignored: true });
          }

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
            // A charged event must be fully validated and persisted before any
            // entitlement is granted. Otherwise a malformed webhook could briefly
            // activate premium access and only fail afterwards.
            if (event === "subscription.charged") {
              const payment = payload?.payload?.payment?.entity;
              if (
                !payment?.id ||
                payment.subscription_id !== subscriptionId ||
                payment.status !== "captured" ||
                !Number.isInteger(payment.amount) ||
                payment.amount <= 0 ||
                payment.currency !== "INR"
              ) {
                throw new Error("Subscription charge webhook did not contain a valid captured INR payment");
              }

              if (!sub.plan_id) {
                throw new Error("Subscription charge cannot be verified without a linked plan");
              }
              const { data: plan, error: planError } = await supabase
                .from("premium_plans")
                .select("price_cents, currency")
                .eq("id", sub.plan_id)
                .maybeSingle();
              if (planError) throw planError;
              if (!plan || plan.price_cents !== payment.amount || (plan.currency ?? "INR") !== payment.currency) {
                throw new Error("Subscription charge amount or currency does not match its HumanLink plan");
              }

              const { error: paymentError } = await supabase.from("payments").upsert({
                user_id: sub.user_id,
                razorpay_order_id: null,
                razorpay_payment_id: payment.id,
                razorpay_subscription_id: subscriptionId,
                amount: payment.amount,
                currency: payment.currency,
                status: "paid",
                plan_name: sub.plan_name,
                plan_id: sub.plan_id,
                verified_at: new Date().toISOString(),
                notes: { source: "razorpay.subscription.charged", invoice_id: payment.invoice_id ?? null },
              }, { onConflict: "razorpay_payment_id", ignoreDuplicates: true });
              if (paymentError) throw paymentError;
            }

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
            const retainPaidAccess = event === "subscription.cancelled" && Boolean(currentEnd) &&
              new Date(currentEnd as string).getTime() > Date.now();
            const nextStatus = event === "subscription.completed"
              ? "expired"
              : retainPaidAccess
                ? "active"
                : event === "subscription.halted" ? "halted" : "cancelled";
            const { error: cancelError } = await supabase
              .from("subscriptions")
              .update({
                status: nextStatus,
                cancel_at_period_end: retainPaidAccess,
                cancelled_at: new Date().toISOString(),
                ...(currentEnd ? { current_period_end: currentEnd, expires_at: currentEnd } : {}),
              })
              .eq("id", sub.id);
            if (cancelError) throw cancelError;

            // Scheduled cancellation keeps access through the paid period.
            if (!retainPaidAccess) {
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
          }

          const { error: processedError } = await supabase.from("razorpay_webhook_events")
            .update({ status: "processed", processed_at: new Date().toISOString(), last_error: null })
            .eq("event_id", eventId);
          if (processedError) throw processedError;
          return Response.json({ ok: true });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown webhook processing error";
          console.error("[razorpay-webhook] event processing failed", event, error);
          const { error: markError } = await supabase.from("razorpay_webhook_events")
            .update({ status: "failed", last_error: message.slice(0, 1000) })
            .eq("event_id", eventId);
          if (markError) console.error("[razorpay-webhook] failed to record event failure", markError);
          // Non-2xx lets Razorpay retry; the event claim function reopens failed events.
          return Response.json({ error: "Webhook processing failed" }, { status: 500 });
        }
      },
    },
  },
});
