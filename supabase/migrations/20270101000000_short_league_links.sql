-- Sandnet: short league links, sandnet.app/l/<slug>
-- Made from the league name; if taken, name + place; else name + number.
-- Old links keep working after a rename (league_slugs keeps every slug).

alter table public.leagues add column if not exists slug text unique;

create table if not exists public.league_slugs (
  slug       text primary key,
  league_id  uuid not null references public.leagues(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists league_slugs_league_id_idx on public.league_slugs(league_id);

-- Anyone who can see the league can see its links (same rules as leagues).
alter table public.league_slugs enable row level security;
drop policy if exists "league_slugs: readable with the league" on public.league_slugs;
create policy "league_slugs: readable with the league" on public.league_slugs
  for select using (exists (select 1 from public.leagues l where l.id = league_slugs.league_id));

-- "Good Vibes Only" -> "good-vibes-only" (accents dropped, max 40 chars)
create or replace function public.slugify(p text) returns text
language sql immutable as $$
  select trim(both '-' from left(regexp_replace(
    translate(lower(coalesce(p, '')), 'áàäâãåéèëêíìïîóòöôõúùüûñçß', 'aaaaaaeeeeiiiiooooouuuuncs'),
    '[^a-z0-9]+', '-', 'g'), 40))
$$;

create or replace function public.pick_league_slug(p_league uuid, p_name text, p_location text)
returns text language plpgsql security definer set search_path = public as $$
declare
  base      text := coalesce(nullif(slugify(p_name), ''), 'league');
  place     text := nullif(slugify(split_part(p_location, ',', 1)), '');  -- "Bondi Beach, NSW" -> bondi-beach
  candidate text := base;
  n         int  := 2;
begin
  if not exists (select 1 from league_slugs where slug = candidate and league_id <> p_league) then
    return candidate;
  end if;
  if place is not null and place <> base then
    candidate := base || '-' || place;
    if not exists (select 1 from league_slugs where slug = candidate and league_id <> p_league) then
      return candidate;
    end if;
  end if;
  loop
    candidate := base || '-' || n;
    exit when not exists (select 1 from league_slugs where slug = candidate and league_id <> p_league);
    n := n + 1;
  end loop;
  return candidate;
end $$;

-- New league or new name: a new slug. Nobody sets it by hand.
create or replace function public.leagues_set_slug() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.slug is null or new.name is distinct from old.name then
    new.slug := pick_league_slug(new.id, new.name, new.location);
  elsif new.slug is distinct from old.slug then
    new.slug := old.slug;
  end if;
  return new;
end $$;

-- Every slug a league ever had stays reserved for it, so old links work.
create or replace function public.leagues_remember_slug() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into league_slugs (slug, league_id) values (new.slug, new.id)
  on conflict (slug) do nothing;
  return null;
end $$;

drop trigger if exists leagues_set_slug on public.leagues;
create trigger leagues_set_slug before insert or update on public.leagues
  for each row execute function public.leagues_set_slug();

drop trigger if exists leagues_remember_slug on public.leagues;
create trigger leagues_remember_slug after insert or update on public.leagues
  for each row when (new.slug is not null) execute function public.leagues_remember_slug();

-- Existing leagues, oldest first (so the oldest keeps the plain name).
do $$
declare r record;
begin
  for r in select id from public.leagues where slug is null order by created_at loop
    update public.leagues set slug = null where id = r.id;
  end loop;
end $$;
