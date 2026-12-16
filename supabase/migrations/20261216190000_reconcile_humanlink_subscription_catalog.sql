-- Keep the public pricing catalogue aligned with the checkout's canonical plans.
-- Existing subscriptions and payments are left untouched.

update public.premium_plans
set is_active = false,
    updated_at = now()
where name = 'New plan'
  and price_cents in (0, 100)
  and is_active = true;

insert into public.premium_plans
  (name, price_cents, currency, interval, features, is_active, sort_order)
select
  'HumanLink NGO',
  19900,
  'INR',
  'month',
  '["NGO verification workflow", "Campaign tools", "Volunteer management"]'::jsonb,
  true,
  50
where not exists (
  select 1 from public.premium_plans where name = 'HumanLink NGO'
);

insert into public.premium_plans
  (name, price_cents, currency, interval, features, is_active, sort_order)
select
  'HumanLink Business Starter',
  29900,
  'INR',
  'month',
  '["Business profile", "Offers and listings", "Basic performance insights"]'::jsonb,
  true,
  60
where not exists (
  select 1 from public.premium_plans where name = 'HumanLink Business Starter'
);