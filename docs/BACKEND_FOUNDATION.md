# ORYTH backend foundation

## Current architecture

ORYTH is a React 19 + TypeScript + Vite application packaged for Android with Capacitor. Its current app state is held in one versioned `AppData` object and persisted to localStorage under `oryth:data:v2`. The existing loader also migrates v1 data without deleting the old key.

## Backend strategy

Use Supabase (PostgreSQL + Supabase Auth) while retaining the current local-first state model.

- `user_profiles`: non-public profile metadata keyed by the Supabase Auth user UUID.
- `user_app_state`: the complete versioned `AppData` JSON snapshot, one row per authenticated user.
- `user_planets`: immutable randomly assigned planet identity (`planet_type` + `planet_seed`) and separately stored appearance/progression metadata.
- Row Level Security ensures authenticated users can only read/write their own app-state row and read their own planet.

## Guest and account behavior

- Guest mode remains the default; no account is required to use the app.
- Guest progress remains local on the device and the existing features continue to work offline.
- Optional account creation/sign-in uses email and password; no phone number, SMS provider, or SIM balance is needed.
- Auth sessions are stored locally and refreshed when nearing expiry.
- After sign-in, the user explicitly checks for a cloud snapshot. If none exists, they may upload local progress. If one exists, the app offers explicit restore or replace actions; neither copy is silently overwritten.
- The current cloud transfer helper removes `ai.apiKey` before upload and blocks sample/demo data.
- Cloud transfer is currently user-initiated. Automatic background sync is not enabled yet.

## Supabase configuration

The Android workflow reads two GitHub Actions repository variables:

- `VITE_SUPABASE_URL`: `https://<project-ref>.supabase.co` (without `/rest/v1/`).
- `VITE_SUPABASE_ANON_KEY`: the Supabase publishable key (or legacy anon key).

Never place a service-role or `sb_secret_` key in the app, repository, or APK. The publishable key is intended for client use with RLS enabled.

Supabase Auth must have Email provider enabled. If email confirmation is enabled, users must confirm their email before the first sign-in. Configure a production SMTP provider in Supabase before public release; Supabase's default email sender is rate-limited and intended for testing.

## Database migration

Apply `supabase/migrations/202612260001_initial_schema.sql` in the Supabase SQL Editor before using cloud snapshot or planet tables. The migration creates the profile and stable planet rows when an Auth user is created.

## Current implementation boundaries

- Email/password sign-up, sign-in, password recovery, local session persistence and explicit cloud transfer controls are implemented in the app account settings.
- Existing guest use and local storage are not gated by authentication.
- Cloud transfer is manual and conflict-aware; it is not automatic continuous sync.
- AI provider API keys remain device-local and are never uploaded.
- Phone/SMS auth and Google OAuth are not configured.


## Current architecture

ORYTH is a React 19 + TypeScript + Vite application packaged for Android with Capacitor. Its current app state is held in one versioned `AppData` object and persisted to localStorage under `oryth:data:v2`. The existing loader also migrates v1 data without deleting the old key.

## Backend strategy

Use Supabase (PostgreSQL + Supabase Auth) while retaining the current local-first state model during the first migration stage.

- `user_profiles`: non-public profile metadata keyed by the Supabase Auth user UUID.
- `user_app_state`: the complete versioned `AppData` JSON snapshot, one row per authenticated user. This avoids rewriting every feature at once and supports a safe initial migration.
- `user_planets`: immutable randomly assigned planet identity (`planet_type` + `planet_seed`) and separately stored appearance/progression metadata.
- Row Level Security ensures authenticated users can only read/write their own app-state row and read their own planet. Planet identity is created by a trusted database trigger and cannot be changed by normal client policies.

The app must continue to work offline. The local snapshot remains the immediate cache; authenticated cloud sync is added as a separate layer with explicit conflict handling. Do not replace local storage with network-only reads. The first client-side sync helpers are in `src/lib/supabase-state.ts`; they require a verified access token and user UUID from the future auth layer and are not yet called by the app UI.

## Migration order

1. Create a Supabase project and apply `supabase/migrations/202612260001_initial_schema.sql` in the Supabase SQL Editor.
2. Configure the Supabase project URL and publishable/anon key as public client build variables (for Vite, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`). These are intended for client use; never put a service-role key in the app, repository, or APK.
3. Add Supabase client configuration and phone OTP sign-in. SMS delivery requires enabling Phone auth and configuring a supported SMS provider/template in Supabase Auth.
4. Add authenticated cloud snapshot sync. On first sign-in, offer to upload the current local snapshot if no cloud snapshot exists; never silently overwrite either side. When a cloud snapshot exists, compare timestamps and ask/resolve safely before choosing a source.
5. Read the user's existing planet row and use its stable type/seed to drive the planet renderer. Never randomize again on later sign-ins.
6. Add support/report records and admin access separately, with stricter policies and no public exposure of phone numbers.

## Important implementation constraints

- Do not store phone numbers in public profile fields. Supabase Auth owns the verified phone identity.
- Do not ship a service-role key in frontend code or GitHub Actions build artifacts.
- Keep existing local data, sample data behavior, import/export, and offline operation intact.
- Treat AI provider keys already stored in local preferences as device-local secrets; do not upload them in the AppData snapshot. The current snapshot helper explicitly blanks `ai.apiKey` before upload and rejects sample/demo data.
- Database migrations must be applied explicitly in the Supabase project before client code relies on the tables.


## Verification status (2026-12-26)

- Email/password sign-up and password sign-in are implemented through Supabase Auth REST endpoints.
- The persisted session is refreshed before cloud backup operations when it is close to expiry. A refresh failure clears the invalid local session.
- Password-recovery email delivery is **not exposed in the Settings UI yet**. The app does not yet have a verified Android deep-link/callback flow to receive the recovery token and securely set a new password. Do not configure or advertise password recovery as complete until that flow is implemented and tested on a real Android device.
- The app currently keeps planet progression inside the user_app_state.app_data.planet snapshot. The separate user_planets row is currently an independent generated identity record; do not treat it as the source of the visible planet appearance/progression until a deliberate reconciliation/migration is implemented.
- The last known successful APK workflow run predates the latest session-refresh commits. A new successful build for the current branch head has not yet been verified.
- Do not merge this draft PR until the latest branch build, email confirmation, guest-to-cloud transfer, restore/replace behavior, and Android email callback requirements have been tested.
