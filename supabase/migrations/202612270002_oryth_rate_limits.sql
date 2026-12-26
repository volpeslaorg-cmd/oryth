-- Server-side rate limiting for public ORYTH ID create/recovery actions.
-- The Edge Function passes only a SHA-256 digest of the client IP; raw addresses are not stored.

create table if not exists public.oryth_rate_limits (
  key_hash text not null,
  action text not null check (action in ('create', 'recover')),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count > 0),
  created_at timestamptz not null default now(),
  primary key (key_hash, action),
  constraint oryth_rate_limits_key_hash_format check (key_hash ~ '^[0-9a-f]{64}$')
);

create index if not exists oryth_rate_limits_created_at_idx
  on public.oryth_rate_limits (created_at);

alter table public.oryth_rate_limits enable row level security;
revoke all on table public.oryth_rate_limits from public, anon, authenticated;
grant all on table public.oryth_rate_limits to service_role;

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
  v_started_at timestamptz;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required';
  end if;
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_action not in ('create', 'recover')
     or p_limit < 1 or p_limit > 20
     or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'invalid rate-limit parameters';
  end if;

  insert into public.oryth_rate_limits (key_hash, action, window_started_at, request_count)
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
  returning request_count, window_started_at into v_count, v_started_at;

  -- Opportunistic bounded-retention cleanup; never affects active windows.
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
