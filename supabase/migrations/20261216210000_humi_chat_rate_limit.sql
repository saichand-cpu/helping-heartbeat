create table if not exists public.humi_chat_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.humi_chat_rate_limits enable row level security;
revoke all on table public.humi_chat_rate_limits from public, anon, authenticated;

create or replace function public.consume_humi_chat_request()
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if v_user_id is null then
    return query select false, 0;
    return;
  end if;

  insert into public.humi_chat_rate_limits(user_id, window_started_at, request_count, updated_at)
  values (v_user_id, now(), 1, now())
  on conflict (user_id) do update
    set window_started_at = case
          when public.humi_chat_rate_limits.window_started_at <= now() - interval '1 minute'
            then now()
          else public.humi_chat_rate_limits.window_started_at
        end,
        request_count = case
          when public.humi_chat_rate_limits.window_started_at <= now() - interval '1 minute'
            then 1
          else public.humi_chat_rate_limits.request_count + 1
        end,
        updated_at = now()
  returning window_started_at, request_count
  into v_window_started_at, v_request_count;

  if v_request_count > 30 then
    return query select false,
      greatest(1, ceil(extract(epoch from (v_window_started_at + interval '1 minute' - now())))::integer);
  else
    return query select true, 0;
  end if;
end;
$$;

revoke all on function public.consume_humi_chat_request() from public, anon;
grant execute on function public.consume_humi_chat_request() to authenticated;