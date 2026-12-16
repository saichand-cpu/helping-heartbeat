-- Subscription state controls premium access and must only be changed by
-- trusted server-side payment and cancellation handlers.
drop policy if exists "users cancel own subs" on public.subscriptions;
revoke update on table public.subscriptions from anon, authenticated;
