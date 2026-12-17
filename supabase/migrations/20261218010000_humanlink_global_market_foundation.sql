-- HumanLink global-market foundation.
-- No donation collection, cross-border transfers, or international checkout is enabled by this migration.
create table if not exists public.humanlink_global_markets (
  country_code text primary key check (country_code ~ '^[A-Z]{2}$'),
  country_name text not null,
  default_currency text not null check (default_currency ~ '^[A-Z]{3}$'),
  default_locale text not null,
  phone_dial_code text not null,
  subscriptions_enabled boolean not null default false,
  partner_payouts_enabled boolean not null default false,
  organisation_verification_enabled boolean not null default false,
  legal_review_status text not null default 'pending' check (legal_review_status in ('pending','in_review','approved','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.humanlink_global_markets
(country_code,country_name,default_currency,default_locale,phone_dial_code,subscriptions_enabled,partner_payouts_enabled,organisation_verification_enabled,legal_review_status)
values
('IN','India','INR','en-IN','+91',true,true,true,'in_review'),
('AE','United Arab Emirates','AED','en-AE','+971',false,false,false,'pending'),
('GB','United Kingdom','GBP','en-GB','+44',false,false,false,'pending'),
('US','United States','USD','en-US','+1',false,false,false,'pending'),
('CA','Canada','CAD','en-CA','+1',false,false,false,'pending'),
('AU','Australia','AUD','en-AU','+61',false,false,false,'pending')
on conflict (country_code) do update set
 country_name=excluded.country_name,
 default_currency=excluded.default_currency,
 default_locale=excluded.default_locale,
 phone_dial_code=excluded.phone_dial_code,
 updated_at=now();

alter table public.humanlink_global_markets enable row level security;
drop policy if exists "Anyone can read enabled market metadata" on public.humanlink_global_markets;
create policy "Anyone can read enabled market metadata"
on public.humanlink_global_markets for select to anon, authenticated
using (true);

revoke insert, update, delete on public.humanlink_global_markets from anon, authenticated;
grant select on public.humanlink_global_markets to anon, authenticated;
