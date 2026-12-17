-- Arenix: league image (logo). Paste all of this in the Supabase SQL editor and press Run.

-- 1) Where the league keeps its image
alter table public.leagues add column if not exists logo_url text;

-- 2) A public folder for league images (pictures only, 2 MB max)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('league-logos', 'league-logos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- 3) Anyone can see league images; only that league's admins can add, change or remove them.
--    Files live in a folder named after the league id.
create policy "League logos are public"
  on storage.objects for select
  using (bucket_id = 'league-logos');

create policy "League admins add logos"
  on storage.objects for insert to authenticated
  with check (case when bucket_id = 'league-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    then public.my_league_has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end);

create policy "League admins change logos"
  on storage.objects for update to authenticated
  using (case when bucket_id = 'league-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    then public.my_league_has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end);

create policy "League admins remove logos"
  on storage.objects for delete to authenticated
  using (case when bucket_id = 'league-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    then public.my_league_has_role(((storage.foldername(name))[1])::uuid, 'admin') else false end);
