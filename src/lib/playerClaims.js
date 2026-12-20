/**
 * Finding yourself in a league (see the player_claims migration).
 *
 * After joining, a member either says "that's me" for a player without an
 * account (an admin confirms it) or, if they aren't on the list, creates
 * their own player. These helpers work out where someone stands from the
 * league's players and their own requests, without touching the network.
 */
import { nameMatches } from './utils'

export const OWN_PLAYER_NAME_MAX = 40

/**
 * Where `userId` stands in a league.
 *   members   league.members ({ userId })
 *   players   league.players ({ id, name, userId })
 *   claims    their own requests ({ id, playerId, status, createdAt }), newest first
 * Returns { isMember, myPlayer, pending, lastRejected, claimable }:
 *   myPlayer      the player linked to them, if any
 *   pending       { claim, player } for their open request, if any
 *   lastRejected  the player of their latest turned-down request, if that's
 *                 the newest thing they did (so the screen can say so)
 *   claimable     players without an account, by name
 */
export function playerClaimState({ userId, members = [], players = [], claims = [] }) {
  const isMember = !!userId && members.some(m => m.userId === userId)
  const myPlayer = (userId && players.find(p => p.userId === userId)) || null
  const byId = new Map(players.map(p => [p.id, p]))

  const pendingClaim = claims.find(c => c.status === 'pending' && byId.has(c.playerId)) || null
  const pending = !myPlayer && pendingClaim ? { claim: pendingClaim, player: byId.get(pendingClaim.playerId) } : null

  const newest = claims[0] || null
  const lastRejected = !myPlayer && !pending && newest?.status === 'rejected' ? byId.get(newest.playerId) || null : null

  const claimable = players
    .filter(p => !p.userId)
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }))

  return { isMember, myPlayer, pending, lastRejected, claimable }
}

/** Players whose name matches what they typed (case and accents ignored). */
export function filterClaimable(players, query) {
  const q = (query || '').trim()
  if (!q) return players
  return players.filter(p => nameMatches(p.name || '', q))
}

/** Their own player's name, cleaned; null when it can't be used. */
export function cleanOwnPlayerName(name) {
  const v = (name || '').replace(/\s+/g, ' ').trim()
  return v.length >= 1 && v.length <= OWN_PLAYER_NAME_MAX ? v : null
}

/** The rows of player_claims as the screens use them. */
export function normalizeClaim(row) {
  return {
    id:        row.id,
    leagueId:  row.league_id,
    playerId:  row.player_id,
    userId:    row.user_id,
    status:    row.status,
    createdAt: row.created_at,
    fullName:  row.profiles?.full_name || '',
    avatarUrl: row.profiles?.avatar_url || null,
  }
}
