-- Allow an administrator to reverse an unpaid commission after a documented refund,
-- chargeback, duplicate, fraud or policy review. Requested commissions must first be
-- released by rejecting their payout request.
alter table public.humanlink_partner_commissions
  add column if not exists reversal_reason text,
  add column if not exists reversed_at timestamptz,
  add column if not exists reversed_by uuid references auth.users(id);

create or replace function public.admin_reverse_humanlink_commission(_commission_id uuid, _reason text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if auth.uid() is null or not private.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required';
  end if;
  if nullif(trim(_reason), '') is null then raise exception 'A reversal reason is required'; end if;

  update public.humanlink_partner_commissions
    set status = 'reversed',
        reversal_reason = left(trim(_reason), 500),
        reversed_at = now(),
        reversed_by = auth.uid()
    where id = _commission_id and status in ('pending','approved');
  return found;
end;
$$;
revoke all on function public.admin_reverse_humanlink_commission(uuid,text) from public, anon;
grant execute on function public.admin_reverse_humanlink_commission(uuid,text) to authenticated;
