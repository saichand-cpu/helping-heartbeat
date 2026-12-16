-- Prevent duplicate subscription rows when payment verification retries race.
-- Existing data was checked for duplicate non-null payment_id values before
-- this index was applied to production.
create unique index if not exists subscriptions_payment_id_uidx
  on public.subscriptions (payment_id)
  where payment_id is not null;
