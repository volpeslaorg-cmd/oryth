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
- Sessions are stored locally and refreshed when close to expiry. Sign-out attempts to revoke the remote Supabase session before clearing the local session; if offline, the app still clears its local session.
- Cloud backup and restore are user-initiated. The app offers explicit upload, restore, or replace choices rather than silently overwriting local or cloud data.
- First upload is insert-only. It cannot replace an existing cloud backup.
- Explicit replacement uses an `updated_at` compare-and-swap guard. If the cloud snapshot changed since it was inspected, the replacement is rejected.
- The upload helper removes `ai.apiKey` and blocks sample/demo data.
- Automatic background sync is not implemented.
- Password recovery is implemented in Settings through a verified Android deep-link callback and a short-lived recovery access token. The physical-device email round-trip still needs testing.
- Phone/SMS authentication and Google OAuth are not configured.

## Supabase setup

The Android GitHub Actions workflow reads these repository variables:

- `VITE_SUPABASE_URL`: project origin only, e.g. `https://<project-ref>.supabase.co`; do not append `/rest/v1/`.
- `VITE_SUPABASE_ANON_KEY`: the Supabase publishable key (or legacy anon key).

A publishable key is intended for client-side use with RLS enabled. Never put a `sb_secret_` or `service_role` key in frontend code, GitHub, or an APK.

Enable the Email provider in Supabase Auth. If email confirmation is enabled, users must confirm their email before signing in. Configure a production SMTP provider before public release; the default Supabase sender is rate-limited and intended for testing.

Apply `supabase/migrations/202612260001_initial_schema.sql` in the Supabase SQL Editor before relying on the database tables. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for dashboard setup and manual verification steps.

## Planet identity boundary

The visible planet and its progression currently live inside `user_app_state.app_data.planet`. The separate `user_planets` row is currently an independent generated identity record; it is not yet reconciled with the guest planet or used as the renderer's source of truth. Do not switch the visible planet to that row until a deliberate migration preserves existing planet progress.

## Verification status — 2026-12-26

- Latest code change: `2589e74668a63d55f0a8099455b23b9e4b0d8f7f`. Latest branch documentation change: `b89f6be3c7f6e357fcc70a8edd947cb1467e4e8a`.
- Android workflow run [51983612009](https://github.com/volpeslaorg-cmd/oryth/actions/runs/51983612009) completed successfully for code commit `02d4b480f258afa54d1499c4a72c86cbb4a7a443). The `build-apk` job completed the web build, Android packaging, and APK artifact upload.
- Artifact [ORYTH-debug-apk](https://github.com/volpeslaorg-cmd/oryth/actions/runs/51983612009/artifacts/17924734678) is available until 2027-03-26. It predates the subsequent cloud-upload UI fix, so use a newer successful build for final installation testing.
- Workflow run [51984074252](https://github.com/volpeslaorg-cmd/oryth/actions/runs/51984074252) was queued for the subsequent code/docs commits when this note was prepared. Do not treat those later commits as build-verified until their run succeeds.
- CI success confirms compilation and debug APK packaging. It does not prove that Supabase's live schema/settings or email delivery work, nor does it replace testing on a physical Android device.
- The draft pull request remains unmerged and `main` is unchanged. Do not merge until the live Supabase setup and physical-device checks below have passed.
