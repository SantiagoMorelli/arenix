/**
 * League home, one line on top when there's something to do about who's who:
 *   - a member without a player: "Find your player" (opens /league/:id/me),
 *     or "Waiting for an admin" while their request is open;
 *   - an admin with "that's me" requests: how many, opening Settings.
 * Shows nothing otherwise, or before the player_claims SQL is applied.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GroupCard, Row } from '../mixto/MixtoParts'
import { playerClaimState } from '../../lib/playerClaims'
import { getMyClaims, getPendingClaims } from '../../services/playerClaimService'

export default function FindMePrompt({ league, userId, isAdmin, onOpenSettings, className = 'mb-5' }) {
  const navigate = useNavigate()
  const leagueId = league?.id
  const [mine, setMine]       = useState(null) // { available, claims }
  const [pending, setPending] = useState(0)

  const isMember = !!userId && (league?.members || []).some(m => m.userId === userId)
  const hasPlayer = !!userId && (league?.players || []).some(p => p.userId === userId)

  useEffect(() => {
    if (!leagueId || !isMember || hasPlayer) return
    let alive = true
    getMyClaims(leagueId, userId).then(r => { if (alive) setMine(r) }).catch(() => {})
    return () => { alive = false }
  }, [leagueId, userId, isMember, hasPlayer])

  useEffect(() => {
    if (!leagueId || !isAdmin) return
    let alive = true
    getPendingClaims(leagueId).then(r => { if (alive) setPending(r.claims.length) }).catch(() => {})
    return () => { alive = false }
  }, [leagueId, isAdmin])

  const rows = []
  if (isAdmin && pending > 0 && onOpenSettings) {
    rows.push(
      <Row
        key="requests"
        label={`${pending} player ${pending === 1 ? 'request' : 'requests'}`}
        sublabel="People saying which player they are"
        onClick={onOpenSettings}
      />
    )
  }
  if (isMember && !hasPlayer && mine?.available) {
    const state = playerClaimState({ userId, members: league.members, players: league.players, claims: mine.claims })
    rows.push(
      <Row
        key="me"
        label={state.pending ? `Waiting for an admin to confirm you're ${state.pending.player.name}` : 'Find your player'}
        sublabel={state.pending ? 'Tap to see or cancel your request' : 'Pick yourself so your matches and stats show on your account'}
        onClick={() => navigate(`/league/${leagueId}/me`)}
      />
    )
  }
  if (rows.length === 0) return null
  return <GroupCard className={className}>{rows}</GroupCard>
}
