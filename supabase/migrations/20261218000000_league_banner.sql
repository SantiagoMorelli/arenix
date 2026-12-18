-- Arenix: league banner. Paste this in the Supabase SQL editor and press Run.
-- The picture goes in the same public bucket as the logo (league-logos, in the
-- league's own folder), so the logo's admin-only storage rules already cover it.

alter table public.leagues add column if not exists banner_url text;
