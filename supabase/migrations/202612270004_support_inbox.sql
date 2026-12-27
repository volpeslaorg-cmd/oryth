-- ORYTH support inbox. Only user IDs explicitly inserted into support_admins can read or manage submissions.
create table if not exists public.support_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
 );
create unique index if not exists support_admins_single_owner_idx on public.support_admins ((true));
alter table public.support_admins enable row level security;
revoke all on table public.support_admins from anon, authenticated;
grant all on table public.support_admins to service_role;

create or replace function public.is_support_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.support_admins where user_id = auth.uid()
  );
$$;
revoke all on function public.is_support_admin() from public, anon;
grant execute on function public.is_support_admin() to authenticated;

-- After verifying the permanent ORYTH account UUID, add exactly that account:
-- insert into public.support_admins (user_id)
-- values ('YOUR_PERMANENT_SUPABASE_AUTH_USER_UUID')
-- on conflict (user_id) do nothing;
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('bug', 'criticism', 'suggestion', 'support', 'other')),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_messages_created_at_idx
  on public.support_messages (created_at desc);
create index if not exists support_messages_status_created_at_idx
  on public.support_messages (status, created_at desc);

drop trigger if exists support_messages_set_updated_at on public.support_messages;
create trigger support_messages_set_updated_at
before update on public.support_messages
for each row execute function public.set_updated_at();

alter table public.support_messages enable row level security;
revoke all on table public.support_messages from anon, authenticated;
grant insert, select, update on table public.support_messages to authenticated;

drop policy if exists "Users can submit their own support messages" on public.support_messages;
create policy "Users can submit their own support messages"
on public.support_messages for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Only ORYTH owner can read support messages" on public.support_messages;
create policy "Only ORYTH owner can read support messages"
on public.support_messages for select
to authenticated
using (public.is_support_admin());

drop policy if exists "Only ORYTH owner can update support messages" on public.support_messages;
create policy "Only ORYTH owner can update support messages"
on public.support_messages for update
to authenticated
using (public.is_support_admin())
with check (public.is_support_admin());
