# ORYTH — Supabase connection setup

## Project URL and client key

Use the project origin only:

`https://nyfkbsrgvqwhrdotanuy.supabase.co`

Do not append `/rest/v1/` to `VITE_SUPABASE_URL`.

The Android build expects these GitHub Actions repository variables:

- `VITE_SUPABASE_URL`: `https://nyfkbsrgvqwhrdotanuy.supabase.co`
- `VITE_SUPABASE_ANON_KEY`: the project's `sb_publishable_` key (or legacy anon key).

A publishable/anon key is designed for client apps when Row Level Security (RLS) is enabled. Never use or expose a `sb_secret_` or `service_role` key in the app, source repository, GitHub Actions variables, or APK.

For local development, copy `.env.example` to `.env.local` and set the same two variables. Do not commit `.env.local`.

## Supabase dashboard setup

1. Open the Supabase project for ORYTH.
2. In Authentication → Providers, make sure Email is enabled.
3. Keep phone/SMS and third-party OAuth disabled unless they are deliberately implemented later.
4. If email confirmation is enabled, users must confirm their address before they can sign in. Use a properly configured SMTP provider before public release; Supabase's default sender is rate-limited and intended for testing.
5. In Project Settings / API, use the publishable key only for the client variable above.

The app currently supports optional email/password sign-up and sign-in. Guest mode remains available and does not require an account.

In Authentication → URL Configuration, add this exact value to **Redirect URLs** (keep the Site URL as your normal project/site URL; do not use the custom scheme as the Site URL):

`com.volpesla.oryth://auth/callback`

This exact callback is used by Android password recovery. A mismatch prevents the recovery link from reopening ORYTH.

## Database migration

Run the SQL in `supabase/migrations/202612260001_initial_schema.sql` once in the Supabase SQL Editor. A successful execution normally reports that the query completed; this migration creates the profile, app-state, and planet tables plus their RLS policies and the new-user trigger.

The client uses these tables:

- `user_profiles`: private profile metadata for the authenticated user.
- `user_app_state`: one private JSON snapshot per user.
- `user_planets`: a generated planet identity record. It is not yet the source of truth for the visible in-app planet.

## How account and cloud data work

- ORYTH remains local-first. Guest progress is stored on the device and remains usable offline.
- Creating an account does not automatically upload or replace local or cloud data.
- After sign-in, use **Check cloud backup** in Settings.
- If no cloud backup exists, **Upload this device data** creates the first backup (insert-only; it cannot overwrite an existing backup).
- If a backup exists, choose explicitly whether to restore the cloud copy onto this device or replace the cloud copy with this device's data.
- A replacement is allowed only if the cloud snapshot is still the exact version you inspected. If it changed meanwhile, the operation stops and asks you to check again.
- Sample/demo data is blocked from upload, and the AI provider API key is stripped from the cloud snapshot.
- Cloud transfer is manual. Automatic background sync is not implemented.

## Not yet available

- Password recovery now sends a Supabase recovery email to `com.volpesla.oryth://auth/callback`; the Android build registers this deep link and the app accepts only recovery tokens delivered to that exact callback. The new-password request uses the short-lived recovery access token and does not persist it. This flow still requires a real-device email round-trip test before public release.
- Google sign-in, phone/SMS sign-in, and automatic background sync are not implemented.
- The separate `user_planets` identity row is not yet reconciled with an existing guest planet. The visible planet and its progression remain in `user_app_state.app_data.planet`; do not treat the separate row as the visible planet source.

## Before public release

Test on a physical Android device:

1. Guest use and offline persistence.
2. Sign-up, email confirmation, and sign-in.
3. Password recovery email opens the installed app through the exact callback above; set a new password and sign in again.
4. First upload from a device with guest progress; verify the saved cloud snapshot is shown after upload.
5. Restore to a second device/account session without losing the source device's local data.
6. Explicit cloud replacement and the stale-version conflict guard.
7. Sign-out and sign-in again; confirm the local progress remains intact and remote sign-out succeeds when online.

Do not merge the backend branch into `main` or call the backend production-ready until these manual checks have passed.
