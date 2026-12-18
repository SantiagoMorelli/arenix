-- Arenix: how the league header behaves with a banner when you scroll.
-- 'pinned' (default): logo and name stay pinned. 'compact': they scroll away
-- and the league name shows next to the back arrow.
-- Paste this in the Supabase SQL editor and press Run.

alter table public.leagues add column if not exists banner_style text not null default 'pinned'
  check (banner_style in ('pinned', 'compact'));
