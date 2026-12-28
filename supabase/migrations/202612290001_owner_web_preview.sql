-- Private, owner-only online preview storage and short-lived access sessions.
create table if not exists public.web_preview_config (
  id text primary key check (id = 'active'),
  storage_prefix text not null,
  updated_at timestamptz not null default now()
);
alter table public.web_preview_config enable row level security;
revoke all on table public.web_preview_config from anon, authenticated;
grant all on table public.web_preview_config to service_role;

create table if not exists public.web_preview_sessions (
  token_hash text primary key,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  storage_prefix text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists web_preview_sessions_expiry_idx
  on public.web_preview_sessions (expires_at);
alter table public.web_preview_sessions enable row level security;
revoke all on table public.web_preview_sessions from anon, authenticated;
grant all on table public.web_preview_sessions to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('oryth-web-preview', 'oryth-web-preview', false, 52428800, null)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = null;
