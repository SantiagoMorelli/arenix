/**
 * Finding yourself in a league: "that's me" requests and creating your own
 * player (see supabase/migrations/20261220000000_player_claims.sql).
 *
 * Until that SQL is applied the table and functions don't exist; reads then
 * resolve to { available: false } so the screens can stay out of the way.
 */
import { supabase } from '../lib/supabase'
import { normalizeClaim } from '../lib/playerClaims'

function missing(error) {
  if (!error) return false
  const msg = `${error.code || ''} ${error.message || ''}`
  return /42P01|42883|PGRST202|PGRST205|does not exist|Could not find/i.test(msg)
}

function friendly(error) {
  return new Error(error?.message || 'Something went wrong. Try again.')
}

/** The signed-in person's own requests in a league, newest first. */
export async function getMyClaims(leagueId, userId) {
  if (!leagueId || !userId) return { available: true, claims: [] }
  const { data, error } = await supabase
    .from('player_claims')
    .select('id, league_id, player_id, user_id, status, created_at')
    .eq('league_id', leagueId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5)
  if (missing(error)) return { available: false, claims: [] }
  if (error) throw friendly(error)
  return { available: true, claims: (data || []).map(normalizeClaim) }
}

/** Admin: open requests in a league, oldest first, with who asked. */
export async function getPendingClaims(leagueId) {
  const { data, error } = await supabase
    .from('player_claims')
    .select('id, league_id, player_id, user_id, status, created_at, profiles!player_claims_user_id_fkey(full_name, avatar_url)')
    .eq('league_id', leagueId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (missing(error)) return { available: false, claims: [] }
  if (error) throw friendly(error)
  return { available: true, claims: (data || []).map(normalizeClaim) }
}

export async function claimPlayer(playerId) {
  const { data, error } = await supabase.rpc('claim_player', { p_player_id: playerId })
  if (error) throw friendly(error)
  return data
}

/** Creates their own player in the league. It joins no tournament. */
export async function createOwnPlayer(leagueId, name) {
  const { data, error } = await supabase.rpc('create_own_player', { p_league_id: leagueId, p_name: name })
  if (error) throw friendly(error)
  return data
}

export async function cancelClaim(claimId) {
  const { error } = await supabase.rpc('cancel_player_claim', { p_claim_id: claimId })
  if (error) throw friendly(error)
}

/** Admin: accept (links the player to that account) or reject. */
export async function decideClaim(claimId, accept) {
  const { data, error } = await supabase.rpc('decide_player_claim', { p_claim_id: claimId, p_accept: accept })
  if (error) throw friendly(error)
  return data
}

/**
 * "I don't play in this league" (supabase/migrations/20261220010000_league_non_players.sql).
 * Resolves to false until that SQL is applied, so the card keeps showing.
 */
export async function getNotPlaying(leagueId, userId) {
  if (!leagueId || !userId) return false
  const { data, error } = await supabase
    .from('league_non_players')
    .select('league_id')
    .eq('league_id', leagueId)
    .eq('user_id', userId)
    .maybeSingle()
  if (missing(error)) return false
  if (error) throw friendly(error)
  return !!data
}

/** Marks (or unmarks) the signed-in member as not playing in the league. */
export async function setNotPlaying(leagueId, notPlaying) {
  const { error } = await supabase.rpc('set_league_not_playing', { p_league_id: leagueId, p_not_playing: !!notPlaying })
  if (error) throw friendly(error)
}
