-- Camera operators ("camarógrafos"), picked per league the same way as
-- scorers: a league_member_permissions row with permission 'film_clips'.
--
--   • Allows the new 'film_clips' permission value.
--   • Only league admins and camera operators can read clips and their
--     player tags (before: every league member). The video export runs
--     with the service key, so it still sees every clip.
--   • A member can't give themselves 'film_clips' (only an admin can).
--
-- Safe to run more than once.

-- 1. Allow the new permission value
ALTER TABLE public.league_member_permissions
  DROP CONSTRAINT IF EXISTS league_member_permissions_permission_check;
ALTER TABLE public.league_member_permissions
  ADD CONSTRAINT league_member_permissions_permission_check CHECK (
    permission IN ('manage_league', 'create_tournament', 'invite_players', 'score_match', 'edit_profile', 'film_clips')
  );

-- 2. Members can still add their own basic permissions, but never 'film_clips'
DROP POLICY IF EXISTS "member_perms: user can self-insert" ON public.league_member_permissions;
CREATE POLICY "member_perms: user can self-insert" ON public.league_member_permissions
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND public.my_league_is_member(league_id)
    AND permission <> 'film_clips'
  );

-- 3. Clips: only admins and camera operators of the league can read them
DROP POLICY IF EXISTS "match_clips: members can view" ON public.match_clips;
DROP POLICY IF EXISTS "match_clips: admins and camera can view" ON public.match_clips;
CREATE POLICY "match_clips: admins and camera can view" ON public.match_clips
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tournaments t
            WHERE t.id = match_clips.tournament_id
            AND (public.my_league_has_role(t.league_id, 'admin')
                 OR public.my_league_has_permission(t.league_id, 'film_clips')))
  );

DROP POLICY IF EXISTS "match_clip_players: members can view" ON public.match_clip_players;
DROP POLICY IF EXISTS "match_clip_players: admins and camera can view" ON public.match_clip_players;
CREATE POLICY "match_clip_players: admins and camera can view" ON public.match_clip_players
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.match_clips c
            JOIN public.tournaments t ON t.id = c.tournament_id
            WHERE c.id = match_clip_players.clip_id
            AND (public.my_league_has_role(t.league_id, 'admin')
                 OR public.my_league_has_permission(t.league_id, 'film_clips')))
  );
