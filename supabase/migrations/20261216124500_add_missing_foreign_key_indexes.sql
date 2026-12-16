-- Add indexes for foreign-key columns flagged by Supabase's performance advisor.
-- The loop only creates an index when no valid, non-partial index already
-- covers the FK columns in leading-column order.
do $$
declare
  r record;
  idx_name text;
begin
  for r in
    select
      c.conrelid::regclass as table_ref,
      c.conrelid::regclass::text as table_name,
      string_agg(format('%I', a.attname), ', ' order by k.ord) as column_sql,
      string_agg(a.attname, '_' order by k.ord) as column_name
    from pg_constraint c
    cross join lateral unnest(c.conkey) with ordinality as k(attnum, ord)
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and not exists (
        select 1
        from pg_index i
        where i.indrelid = c.conrelid
          and i.indisvalid
          and i.indpred is null
          and (i.indkey::smallint[])[0:cardinality(c.conkey)-1] = c.conkey
      )
    group by c.conrelid, c.conname
  loop
    idx_name := left(replace(r.table_name, 'public.', '') || '_' || r.column_name || '_fk_idx', 63);
    execute format('create index if not exists %I on %s (%s)', idx_name, r.table_ref, r.column_sql);
  end loop;
end
$$;
