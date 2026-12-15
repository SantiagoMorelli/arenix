-- =============================================================================
-- Google Drive integration: tournament folders + per-match clips
-- =============================================================================
-- One Google account (the platform owner's) is connected through
-- /api/drive/connect. Arenix only touches files it creates itself
-- (scope drive.file).
--
--   drive_connection   singleton, server-only (encrypted refresh token)
--   drive_leagues      which leagues get automatic folders + their parent folder
--   tournament_drive   folder ids of each tournament (survive renames)
--   match_clips        clips uploaded from the app, tied to a match
--
-- Every write goes through the /api/drive/* functions with the service key.
-- Clients can only read the rows of leagues they belong to. No client policy
-- allows INSERT/UPDATE/DELETE, so folder ids can't be tampered with.
-- Deleting a tournament or match removes these rows but never touches Drive.
-- =============================================================================

-- ── drive_connection ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.drive_connection (
  id                 SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  google_email       TEXT,
  refresh_token_enc  TEXT NOT NULL,
  scope              TEXT,
  connected_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  connected_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.drive_connection ENABLE ROW LEVEL SECURITY;
-- no policies: service role only

-- ── drive_leagues ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.drive_leagues (
  league_id          UUID PRIMARY KEY REFERENCES public.leagues(id) ON DELETE CASCADE,
  enabled            BOOLEAN NOT NULL DEFAULT TRUE,
  parent_folder_id   TEXT,
  parent_folder_name TEXT,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.drive_leagues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "drive_leagues: members can view" ON public.drive_leagues;
CREATE POLICY "drive_leagues: members can view" ON public.drive_leagues
  FOR SELECT USING (public.my_league_is_member(league_id));

-- ── tournament_drive ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tournament_drive (
  tournament_id          UUID PRIMARY KEY REFERENCES public.tournaments(id) ON DELETE CASCADE,
  root_folder_id         TEXT,
  clips_folder_id        TEXT,
  entrevistas_folder_id  TEXT,
  drone_folder_id        TEXT,
  folder_path            TEXT,          -- e.g. "Bondi Beach League/Good Vibes 4"
  status                 TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'ready', 'error')),
  error                  TEXT,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.tournament_drive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tournament_drive: members can view" ON public.tournament_drive;
CREATE POLICY "tournament_drive: members can view" ON public.tournament_drive
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tournaments t
            WHERE t.id = tournament_drive.tournament_id
            AND public.my_league_is_member(t.league_id))
  );

-- ── match_clips ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.match_clips (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id       UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  tournament_id  UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  drive_file_id  TEXT,
  file_name      TEXT NOT NULL,
  original_name  TEXT,
  mime_type      TEXT,
  size_bytes     BIGINT,
  recorded_at    TIMESTAMPTZ,           -- file's lastModified from the phone
  status         TEXT NOT NULL DEFAULT 'uploading'
    CHECK (status IN ('uploading', 'ready', 'failed')),
  uploaded_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_match_clips_match      ON public.match_clips(match_id);
CREATE INDEX IF NOT EXISTS idx_match_clips_tournament ON public.match_clips(tournament_id);
ALTER TABLE public.match_clips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "match_clips: members can view" ON public.match_clips;
CREATE POLICY "match_clips: members can view" ON public.match_clips
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tournaments t
            WHERE t.id = match_clips.tournament_id
            AND public.my_league_is_member(t.league_id))
  );
