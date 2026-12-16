-- Avoid per-row re-evaluation of auth.uid() and the premium guard setting in RLS.
-- Supabase/Postgres can evaluate these scalar subqueries once per statement.
do $$
declare
  p record;
  using_expr text;
  check_expr text;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%'
        or coalesce(qual, '') like '%current_setting(%'
        or coalesce(with_check, '') like '%current_setting(%'
      )
  loop
    using_expr := p.qual;
    check_expr := p.with_check;

    if using_expr is not null then
      using_expr := replace(using_expr, 'auth.uid()', '(select auth.uid())');
      using_expr := replace(using_expr, 'current_setting(''app.bypass_premium_guard''::text, true)', '(select current_setting(''app.bypass_premium_guard''::text, true))');
    end if;
    if check_expr is not null then
      check_expr := replace(check_expr, 'auth.uid()', '(select auth.uid())');
      check_expr := replace(check_expr, 'current_setting(''app.bypass_premium_guard''::text, true)', '(select current_setting(''app.bypass_premium_guard''::text, true))');
    end if;

    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if using_expr is not null then
      stmt := stmt || format(' using (%s)', using_expr);
    end if;
    if check_expr is not null then
      stmt := stmt || format(' with check (%s)', check_expr);
    end if;
    execute stmt;
  end loop;
end
$$;

-- This table has no client-facing RLS policies and is only accessed by
-- trusted server-side broadcast jobs. Remove unnecessary client SQL grants.
revoke all privileges on table public.notification_broadcasts from anon, authenticated;
