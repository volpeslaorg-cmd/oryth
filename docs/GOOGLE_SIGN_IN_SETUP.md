# ORYTH — Google sign-in setup

ORYTH now uses Google OAuth for account creation and sign-in. Email/password forms and email password-recovery UI have been removed from the app. Guest mode and the existing manual cloud backup/restore controls remain available. Existing Supabase users and their cloud data are not deleted.

## Supabase dashboard

1. Open the ORYTH Supabase project.
2. Go to Authentication → Sign In / Providers (or Providers).
3. Enable Google.
4. Create an OAuth client in Google Cloud Console (OAuth client type: Web application).
5. In Google Cloud Console, add the Supabase callback URL shown by the Supabase Google provider setup page as an authorized redirect URI. Copy the exact URL from Supabase; it normally has the form `https://<project-ref>.supabase.co/auth/v1/callback`.
6. Copy the Google Client ID and Client Secret into the Google provider fields in Supabase and save.
7. In Authentication → URL Configuration → Redirect URLs, keep this exact Android callback allow-listed: `com.volpesla.oryth://auth/callback`. Keep Site URL as the normal site URL, not the Android custom scheme.

Never put the Google Client Secret in the app, GitHub repository variables, or an APK. It belongs only in the Supabase dashboard.

## Android callback

The app starts Google OAuth through Supabase Auth using Capacitor Browser (system browser / Android Custom Tab), then requests the Android callback above. This avoids trying to run Google's login page inside the app's embedded WebView. Supabase redirects back with an access token and refresh token in the URL fragment. The Capacitor deep-link listener reads those tokens, fetches the authenticated user from Supabase, and persists the session locally.

## Existing data and limitations

- Guest mode remains available.
- Signing in does not upload, replace, or delete local progress.
- Cloud upload, restore, and explicit replace remain manual.
- Existing email/password accounts and cloud rows are not deleted, but the app no longer exposes email/password sign-in. Google sign-in to an existing account will only connect to the same user if the Supabase account-linking behavior/provider identity matches; do not assume unrelated email/password accounts are automatically merged.
- Google sign-in must be configured in Supabase and Google Cloud before the button can complete sign-in.
- No APK has been built as part of this change.
