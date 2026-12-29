-- Keep the owner's internal build number separate from the public player version.
alter table public.app_releases
  add column if not exists public_version text;

-- Existing stable releases already use their public version in the version column.
update public.app_releases
set public_version = version
where channel = 'stable'
  and public_version is null;
