# ORYTH backend foundation

## Architecture

ORYTH is a React + TypeScript + Vite app packaged for Android with Capacitor. The app remains local-first: its versioned `AppData` snapshot is stored in localStorage under `oryth:data:v2`. Guest use and offline features remain available without an account.

Supabase provides Google OAuth authentication and a private cloud snapshot:
- `user_profiles`: private profile metadata keyed by the Supabase Auth user UUID.
- `user_app_state`: one versioned `AppData` JSON snapshot per authenticated user.
- `user_planets`: a generated persistent planet identity record.
- Row Level Security restricts access to each authenticated user's own rows.

## Account and backup behavior

- Guest mode is the default; no sign-in is required.
- The app account screen uses Google sign-in through Supabase Auth OAuth. Email/password sign-up, sign-in, and password recovery UI have been removed.
- The Android callback is `com.volpesla.oryth://auth/callback`; the Capacitor deep-link listener handles the OAuth token response and stores the session.
- Sessions are stored locally and refreshed when close to expiry. Sign-out attempts to revoke the remote Supabase session before clearing the local session.
- Cloud backup and restore are user-initiated. The app offers explicit upload, restore, or replace choices rather than silently overwriting local or cloud data.
- First upload is insert-only. Explicit replacement uses an `updated_at` compare-and-swap guard.
- The upload helper removes `ai.apiKey` and blocks sample/demo data.
- Automatic background sync is not implemented.
- Existing Supabase email/password users and cloud rows are not deleted, but the current app UI no longer offers email/password access. Google account linking must be handled carefully; do not assume two separate accounts are automatically merged.

## Supabase setup

The Android GitHub Actions workflow reads:
- `VITE_SUPABASE_URL`: project origin only.
- `VITE_SUPABASE_ANON_KEY`: the Supabase publishable key (or legacy anon key).

A publishable key is intended for client-side use with RLS enabled. Never put a `sb_secret_` or `service_role` key in frontend code, GitHub, or an APK.

Enable the Google provider in Supabase Auth and configure a Google OAuth Web client. The exact Supabase callback URL shown in the provider setup page must be added to Google Cloud Console as an authorized redirect URI. Add `com.volpesla.oryth://auth/callback` to Supabase Authentication → URL Configuration → Redirect URLs. Keep Site URL as a normal website URL, not the Android custom scheme. Detailed steps are in [GOOGLE_SIGN_IN_SETUP.md](./GOOGLE_SIGN_IN_SETUP.md).

Apply `supabase/migrations/202612260001_initial_schema.sql` in the Supabase SQL Editor before relying on the database tables.

## Planet identity boundary

The visible planet and its progression currently live inside `user_app_state.app_data.planet`. The separate `user_planets` row is currently an independent generated identity record; it is not yet reconciled with the guest planet or used as the renderer's source of truth. Do not switch the visible planet to that row until a deliberate migration preserves existing planet progress.

## Verification status

Google OAuth has been added to the code branch but still requires Supabase and Google Cloud configuration plus physical Android testing. No APK has been built for this change. CI compilation and live OAuth callback testing remain outstanding. The draft pull request remains unmerged and `main` is unchanged.
