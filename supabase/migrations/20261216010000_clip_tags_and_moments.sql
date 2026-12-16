-- ============================================================================
-- Clip tags + tournament moments.
--
--   • match_clips.scope: 'match' (uploaded from a match) or 'tournament'
--     ("Tournament moments": arrival, warm-up, venue, crowd, drone, podium,
--     and interviews of the day). Tournament clips have no match_id.
--   • match_clips.clip_type: optional type (serve, spike, celebration, drone…).
--     The list lives in src/lib/clipTypes.js, so no CHECK here.
--   • match_clips.recorded_at_source: where recorded_at came from:
--     'video' (the video's own creation time), 'file' (phone file date) or NULL.
--   • match_clip_players: optional players tagged on a clip.
--
-- Additive: the current app keeps working before and after. Safe to re-run.
-- Writes go through /api/drive/clips with the service key; members can read.
-- ============================================================================
ALTER TABLE public.match_clips ALTER COLUMN match_id DROP NOT NULL;
ALTER TABLE public.match_clips ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'match';
ALTER TABLE public.match_clips ADD COLUMN IF NOT EXISTS clip_type TEXT;
ALTER TABLE public.match_clips ADD COLUMN IF NOT EXISTS recorded_at_source TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'match_clips_scope_check') THEN
    ALTER TABLE public.match_clips
      ADD CONSTRAINT match_clips_scope_check CHECK (
        (scope = 'match' AND match_id IS NOT NULL) OR (scope = 'tournament' AND match_id IS NULL)
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.match_clip_players (
  clip_id    UUID NOT NULL REFERENCES public.match_clips(id) ON DELETE CASCADE,
  player_id  UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  PRIMARY KEY (clip_id, player_id)
);
CREATE INDEX IF NOT EXISTS idx_match_clip_players_player ON public.match_clip_players(player_id);
ALTER TABLE public.match_clip_players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "match_clip_players: members can view" ON public.match_clip_players;
CREATE POLICY "match_clip_players: members can view" ON public.match_clip_players
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.match_clips c
            JOIN public.tournaments t ON t.id = c.tournament_id
            WHERE c.id = match_clip_players.clip_id
            AND public.my_league_is_member(t.league_id))
  );
