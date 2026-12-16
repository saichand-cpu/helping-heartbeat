-- Restore the previously requested India launch pricing: NGO Partner ₹299 and HumanLink Pro ₹599.
-- No active subscriptions or payments exist, and no Razorpay plan IDs have been issued yet.

update public.premium_plans
set price_cents = 29900, updated_at = now()
where name = 'HumanLink NGO';

insert into public.premium_plans
  (name, price_cents, currency, interval, features, is_active, sort_order)
select
  'HumanLink Pro',
  59900,
  'INR',
  'month',
  '["Gold Pro badge", "Commercial post publishing", "Priority visibility", "Profile and content insights"]'::jsonb,
  true,
  25
where not exists (
  select 1 from public.premium_plans where name = 'HumanLink Pro'
);