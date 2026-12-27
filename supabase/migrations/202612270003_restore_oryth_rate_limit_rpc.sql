-- Repair the ORYTH rate-limit RPC without changing or deleting any player data.
-- The existing rate-limit table and its rows are preserved.

create or replace function public.consume_oryth_rate_limit(
  p_key_hash text,
  p_action text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role required';
  end if;

  if p_key_hash is null
     or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_action is null
     or p_action not in ('create', 'recover')
     or p_limit is null
     or p_limit < 1 or p_limit > 20
     or p_window_seconds is null
     or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'invalid rate-limit parameters';
  end if;

  insert into public.oryth_rate_limits (
    key_hash,
    action,
    window_started_at,
    request_count
  )
  values (p_key_hash, p_action, now(), 1)
  on conflict (key_hash, action) do update
    set window_started_at = case
          when public.oryth_rate_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= now()
          then now()
          else public.oryth_rate_limits.window_started_at
        end,
        request_count = case
          when public.oryth_rate_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= now()
          then 1
          else public.oryth_rate_limits.request_count + 1
        end
  returning request_count into v_count;

  -- Occasionally remove only stale rate-limit records; active windows remain untouched.
  if random() < 0.01 then
    delete from public.oryth_rate_limits
    where created_at < now() - interval '2 days';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_oryth_rate_limit(text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_oryth_rate_limit(text, text, integer, integer)
  to service_role;

-- Make the newly-created RPC visible to PostgREST immediately.
notify pgrst, 'reload schema';
