-- Calculate renewal commission per recurring Razorpay subscription.
-- New subscriptions retain the first-payment rate; subsequent charges on the
-- same subscription earn the renewal rate.
create or replace function private.create_humanlink_partner_commission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_partner uuid;
  v_commission bigint;
  v_rate numeric(5,4);
  v_prior_count integer;
begin
  if new.status is distinct from 'paid'
     or new.user_id is null or new.plan_id is null
     or new.amount is null or new.amount <= 0
     or new.plan_name not like 'HumanLink %' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status is not distinct from 'paid' then return new; end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select r.partner_user_id into v_partner
  from public.humanlink_partner_referrals r
  join public.humanlink_partner_profiles p on p.user_id = r.partner_user_id
  where r.referred_user_id = new.user_id and p.status = 'active';

  if v_partner is null then return new; end if;

  select count(*)::integer into v_prior_count
  from public.humanlink_partner_commissions c
  join public.payments prior_payment on prior_payment.id = c.payment_id
  where c.referred_user_id = new.user_id
    and (
      (new.razorpay_subscription_id is not null
        and prior_payment.razorpay_subscription_id = new.razorpay_subscription_id)
      or
      (new.razorpay_subscription_id is null
        and prior_payment.razorpay_subscription_id is null)
    );

  v_rate := case when v_prior_count = 0 then 0.2000 else 0.1500 end;
  v_commission := floor(new.amount::numeric * v_rate)::bigint;
  if v_commission <= 0 then return new; end if;

  insert into public.humanlink_partner_commissions (
    partner_user_id, referred_user_id, payment_id, plan_name,
    gross_amount_paise, commission_rate, commission_amount_paise, available_at
  ) values (
    v_partner, new.user_id, new.id, new.plan_name,
    new.amount, v_rate, v_commission, now() + interval '7 days'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$$;

revoke all on function private.create_humanlink_partner_commission() from public, anon, authenticated;
drop trigger if exists humanlink_create_partner_commission_after_payment on public.payments;
create trigger humanlink_create_partner_commission_after_payment
after insert or update of status on public.payments
for each row execute function private.create_humanlink_partner_commission();
