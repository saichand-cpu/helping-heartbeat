-- Deduplicate Razorpay webhook deliveries and prevent duplicate payment identities.
create table if not exists public.razorpay_webhook_events (
  event_id text primary key,
  event_name text not null,
  subscription_id text,
  payload_hash text not null,
  status text not null default 'processing' check (status in ('processing','processed','failed')),
  attempt_count integer not null default 1 check (attempt_count > 0),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text
);
alter table public.razorpay_webhook_events enable row level security;
revoke all on public.razorpay_webhook_events from public, anon, authenticated;
grant all on public.razorpay_webhook_events to service_role;
create index if not exists razorpay_webhook_events_status_received_idx
  on public.razorpay_webhook_events (status, received_at);
create unique index if not exists payments_razorpay_payment_id_uidx
  on public.payments (razorpay_payment_id) where razorpay_payment_id is not null;
create unique index if not exists payments_razorpay_order_id_uidx
  on public.payments (razorpay_order_id) where razorpay_order_id is not null;
