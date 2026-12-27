-- Private staged releases. Only the Edge Function's service role can read/write this table.
create table if not exists public.app_releases (
  channel text primary key check (channel in ('owner', 'stable')),
  version text not null,
  storage_path text not null,
  title text,
  notes jsonb not null default '[]'::jsonb,
  release_date date not null default current_date,
  minimum_supported_version text,
  updated_at timestamptz not null default now()
);

alter table public.app_releases enable row level security;
revoke all on table public.app_releases from anon, authenticated;
grant all on table public.app_releases to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('oryth-updates', 'oryth-updates', false, 157286400, array['application/vnd.android.package-archive'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
