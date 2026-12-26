# ORYTH — Supabase connection setup

## Project URL and client key

Use the project origin only:

`https://nyfkbsrgvqwhrdotanuy.supabase.co`

Do not append `/rest/v1/` to `VITE_SUPABASE_URL`.

The Android build expects these GitHub Actions repository variables:
- `VITE_SUPABASE_URL`: the Supabase project origin.
- `VITE_SUPABASE_ANON_KEY`: the project's publishable key (or legacy anon key).

Never use or expose a `sb_secret_` or `service_role` key in the app, source repository, GitHub Actions variables, or APK.

## Enable Google sign-in

1. Open the ORYTH Supabase project.
2. Go to Authentication → Sign In / Providers → Google and enable it.
3. Create a Google OAuth client with application type **Web application** in Google Cloud Console.
4. In Google Cloud Console, add the exact Supabase callback URL displayed in the Supabase Google provider setup as an authorized redirect URI. It normally resembles `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Copy the Google Client ID and Client Secret into the Google provider settings in Supabase and save.
6. In Authentication → URL Configuration → Redirect URLs, make sure this exact Android callback is listed: `com.volpesla.oryth://auth/callback`.
7. Keep Site URL as the normal website URL. Do not put the Android custom scheme in Site URL.

The Google Client Secret belongs only in the Supabase dashboard. Never add it to GitHub, app code, repository variables, or an APK.

Detailed instructions: [GOOGLE_SIGN_IN_SETUP.md](./GOOGLE_SIGN_IN_SETUP.md).

## Database migration

Run `supabase/migrations/202612260001_initial_schema.sql` once in the Supabase SQL Editor. It creates the profile, app-state, and planet tables plus their RLS policies and new-user trigger.

## Account and cloud data

- Guest mode remains available and does not require an account.
- The account screen now offers Google sign-in instead of email/password forms.
- Email/password UI and password-recovery UI have been removed from the app. Existing Supabase email/password users and their cloud records are not deleted.
- Signing in does not automatically upload or replace local or cloud data.
- After sign-in, use **Check cloud backup** in Settings.
- If no cloud backup exists, **Upload this device data** creates the first backup (insert-only).
- If a backup exists, choose explicitly whether to restore the cloud copy onto this device or replace the cloud copy with this device's data.
- Cloud transfer is manual; automatic background sync is not implemented.
- Sample/demo data cannot be uploaded, and the AI provider API key is stripped from the cloud snapshot.

## Before public release

Test Google sign-in on a physical Android device, including first install/cold-start callback, existing session refresh, sign-out, guest-to-cloud upload, restore, and guarded replacement. No APK has been built for the Google sign-in change yet.
