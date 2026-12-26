# ORYTH backend foundation

## Architecture

ORYTH is a React + TypeScript + Vite app packaged for Android with Capacitor. The existing app remains local-first: its versioned `AppData` snapshot is stored in localStorage under `oryth:data:v2`. Guest use and offline features remain available without an account.

Supabase provides optional email/password authentication and a private cloud snapshot:

- `user_profiles`: private profile metadata keyed by the Supabase Auth user UUID.
- `user_app_state`: one versioned `AppData` JSON snapshot per authenticated user.
- `user_planets`: a generated persistent planet identity record.
- Row Level Security restricts access to each authenticated user's own rows.

## Account and backup behavior

- Guest mode is the default; no sign-up is required.
- Email/password sign-up and sign-in use Supabase Auth REST endpoints.
- Sessions are stored locally and refreshed when close to expiry.
- Cloud backup and restore are user-initiated. The app offers explicit upload, restore, or replace choices rather than silently overwriting local or cloud data.
- The upload helper removes `ai.apiKey` and blocks sample/demo data.
- Automatic background sync is not implemented.
- Password recovery is not available in the Settings UI yet. A secure Android deep-link callback and new-password flow must be implemented and tested before enabling it.
- Phone/SMS authentication and Google OAuth are not configured.

## Supabase setup

The Android GitHub Actions workflow reads these repository variables:

- `VITE_SUPABASE_URL`: project origin only, e.g. `https://<project-ref>.supabase.co`; do not append `/rest/v1/`.
- `VITE_SUPABASE_ANON_KEY`: the Supabase publishable key (or legacy anon key).

A publishable key is intended for client-side use with RLS enabled. Never put a `sb_secret_` or `service_role` key in frontend code, GitHub, or an APK.

Enable the Email provider in Supabase Auth. If email confirmation is enabled, users must confirm their email before signing in. Configure a production SMTP provider before public release; the default Supabase sender is rate-limited and intended for testing.

Apply `supabase/migrations/202612260001_initial_schema.sql` in the Supabase SQL Editor before relying on the database tables.

## Planet identity boundary

The visible planet and its progression currently live inside `user_app_state.app_data.planet`. The separate `user_planets` row is currently an independent generated identity record; it is not yet reconciled with the guest planet or used as the renderer's source of truth. Do not switch the visible planet to that row until a deliberate migration preserves existing planet progress.

## Verification status — 2026-12-26

- The latest Android debug APK workflow for branch `backend-foundation` succeeded.
- Workflow run: [Build ORYTH APK](https://github.com/volpeslaorg-cmd/oryth/actions/runs/51883010715).
- The workflow uploaded the `ORYTH-debug-apk` artifact. It did not publish a GitHub Release because this run was on the feature branch.
- CI success confirms the configured web build and Android debug APK packaging completed. It does not replace testing sign-up, email confirmation, guest-to-cloud transfer, restore/replace, or the app on a physical Android device.
- The draft pull request remains unmerged. Do not merge until those manual checks are completed.
