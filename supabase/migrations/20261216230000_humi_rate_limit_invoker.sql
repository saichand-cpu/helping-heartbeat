-- The rate-limit routine only touches the caller's own row. Keep it SECURITY INVOKER
-- and enforce ownership with RLS rather than adding another SECURITY DEFINER RPC.

drop policy if exists humi_chat_rate_limits_own on public.humi_chat_rate_limits;
create policy humi_chat_rate_limits_own
on public.humi_chat_rate_limits
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

grant select, insert, update on public.humi_chat_rate_limits to authenticated;
alter function public.consume_humi_chat_request() security invoker;
revoke all on function public.consume_humi_chat_request() from public, anon;
grant execute on function public.consume_humi_chat_request() to authenticated;