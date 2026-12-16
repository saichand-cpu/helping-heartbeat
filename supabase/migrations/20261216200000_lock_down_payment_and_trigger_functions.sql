-- Trigger guards are only meant to execute as table triggers, not as public RPCs.
revoke all on function public.enforce_humanlink_help_post_safety() from public, anon, authenticated;
revoke all on function public.enforce_humanlink_high_risk_request_safety() from public, anon, authenticated;
revoke all on function public.enforce_humanlink_message_safety() from public, anon, authenticated;
revoke all on function public.enforce_humanlink_request_safety() from public, anon, authenticated;

-- Premium activation must only be performed by the verified server-side payment flow.
-- Client-callable execution would allow an authenticated user to self-upgrade.
revoke all on function public.activate_premium(uuid) from public, anon, authenticated;