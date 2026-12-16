-- Remove an exact duplicate SELECT policy on reports. The remaining
-- "Users can view own reports" policy has identical roles and predicates.
drop policy if exists "Users read own reports" on public.reports;
