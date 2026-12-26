# ORYTH ID setup

ORYTH ID uses Supabase Auth's email/password provider with an internal, non-deliverable alias. Users do not enter a real email address, and ORYTH does not send login or recovery emails. Password recovery uses the one-time recovery code shown when the account is created.

## One-time Supabase setup

1. Open the Supabase project `nyfkbsrgvqwhrdotanuy`.
2. Open **SQL Editor** and run the complete migration in `supabase/migrations/202612270001_oryth_id_accounts.sql`.
3. Run the additional migration `supabase/migrations/202612270002_oryth_rate_limits.sql` to enable server-side limits for account creation and recovery.
4. In **Authentication → Sign In / Providers**, keep the Email provider enabled and enable **Anonymous Sign-Ins**. Email confirmation does not need SMTP for ORYTH ID because the Edge Function creates the internal account as confirmed.
5. Deploy the Edge Function named `oryth-account` from `supabase/functions/oryth-account/index.ts`. The repository includes `supabase/config.toml` with JWT verification disabled for this function; the function itself verifies the guest JWT for account conversion.
6. Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as server environment variables. Keep the service-role key only on Supabase's server. Never add it to GitHub Actions variables used by the app, Vite environment variables, or the Android app.

With the Supabase CLI, from the repository root:

```sh
npx supabase login
npx supabase link --project-ref nyfkbsrgvqwhrdotanuy
npx supabase functions deploy oryth-account
```

## Important behavior

- Public account creation is limited to 5 attempts per IP per hour; recovery is limited to 5 attempts per IP per 15 minutes. Rate-limit counters store a SHA-256 digest rather than a raw IP address.
- Creating an ORYTH ID converts the current anonymous Supabase user. The SQL function transfers the user's profile, planet identity/seed, and cloud app snapshot to the permanent account in one database transaction.
- If the transfer fails, the new auth user is removed and the guest account remains.
- A cloud snapshot is never overwritten silently. If a different cloud snapshot exists, the app asks before replacing it.
- The recovery code is displayed only when issued or rotated. Store it somewhere safe outside the phone. The server stores only a PBKDF2 hash.
- Losing both the ORYTH ID/password and the recovery code means the account cannot be recovered. There is no email-based recovery.
- After the first cloud snapshot is restored or explicitly reconciled, ORYTH ID automatically uploads local changes with a short debounce. If another device changed the cloud copy first, compare-and-swap stops the automatic write and asks the user to review/restore/replace; there is no silent last-write-wins overwrite or automatic merge of simultaneous edits.
