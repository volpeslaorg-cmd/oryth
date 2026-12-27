-- ORYTH ID: password-based account recovery without email or Google OAuth.
-- Apply this migration before deploying the oryth-account Edge Function.

create table if not exists public.oryth_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  oryth_id text not null unique,
  email_alias text not null unique,
  recovery_salt text not null,
  recovery_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint oryth_accounts_id_format check (oryth_id ~ '^ORY-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$')
);

alter table public.oryth_accounts enable row level security;
revoke all on table public.oryth_accounts from anon, authenticated;
grant all on table public.oryth_accounts to service_role;

create or replace function public.transfer_oryth_guest_data(
  p_guest_id uuid,
  p_account_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required';
  end if;
  if p_guest_id is null or p_account_id is null or p_guest_id = p_account_id then
    raise exception 'invalid account transfer';
  end if;

  -- Never overwrite a destination app snapshot.
  if exists (select 1 from public.user_app_state where user_id = p_account_id) then
    raise exception 'destination account already has app data';
  end if;

  -- The auth trigger creates default profile/planet rows for the new user.
  -- Replace only those newly-created defaults with the guest's existing identity.
  delete from public.user_planets where user_id = p_account_id;
  delete from public.user_profiles where user_id = p_account_id;

  update public.user_profiles set user_id = p_account_id where user_id = p_guest_id;
  update public.user_planets set user_id = p_account_id where user_id = p_guest_id;
  update public.user_app_state set user_id = p_account_id where user_id = p_guest_id;
end;
$$;

revoke all on function public.transfer_oryth_guest_data(uuid, uuid) from public, anon, authenticated;
grant execute on function public.transfer_oryth_guest_data(uuid, uuid) to service_role;
