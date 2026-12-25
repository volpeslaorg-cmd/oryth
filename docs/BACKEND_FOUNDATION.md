# ORYTH backend foundation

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
