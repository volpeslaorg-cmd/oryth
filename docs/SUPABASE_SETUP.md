# ORYTH — Supabase connection setup

## Project URL

Use the project origin only. For this project it is:

`https://nyfkbsrgvqwhrdotanuy.supabase.co`

Do not include `/rest/v1/` in `VITE_SUPABASE_URL`; that is the REST API path, not the project URL.

## Client environment

Copy `.env.example` to `.env.local` and set:

- `VITE_SUPABASE_URL=https://nyfkbsrgvqwhrdotanuy.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<your sb_publishable_ key>`

The publishable key is intended for client-side use. Never use a `sb_secret_` or `service_role` key in the app, source repository, APK, or Vite environment.

Do not commit `.env.local`. Configure the same variables in the build environment when building the APK.

## Current implementation boundary

This branch currently contains the database migration and validated public configuration boundary. The app is not yet performing authentication or cloud synchronization. Those steps must be implemented and tested separately so local data is not overwritten and AI provider API keys remain device-local.
