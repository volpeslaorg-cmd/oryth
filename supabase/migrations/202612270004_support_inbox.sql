-- ORYTH support inbox. Only the explicitly pinned owner account can read or manage submissions.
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
using (auth.uid() = '3217f00c-6eda-4daa-abf3-d17c9d2e9ea9'::uuid);

drop policy if exists "Only ORYTH owner can update support messages" on public.support_messages;
create policy "Only ORYTH owner can update support messages"
on public.support_messages for update
to authenticated
using (auth.uid() = '3217f00c-6eda-4daa-abf3-d17c9d2e9ea9'::uuid)
with check (auth.uid() = '3217f00c-6eda-4daa-abf3-d17c9d2e9ea9'::uuid);
