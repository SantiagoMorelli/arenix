/**
 * League home, one line on top when there's something to do about who's who:
 *   - a member without a player: "Find your player" (opens /league/:id/me),
 *     or "Waiting for an admin" while their request is open;
 *   - an admin with "that's me" requests: how many, opening Settings.
 * A member who doesn't play (an organiser, a camera operator…) can tap
 * "I don't play in this league" to hide "Find your player" for good there.
 * Shows nothing otherwise, or before the player_claims SQL is applied.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GroupCard, Row } from '../mixto/MixtoParts'
import { playerClaimState } from '../../lib/playerClaims'
import { useToast } from '../../contexts/ToastContext'
import { getMyClaims, getPendingClaims, getNotPlaying, setNotPlaying } from '../../services/playerClaimService'

export default function FindMePrompt({ league, userId, isAdmin, onOpenSettings, className = 'mb-5' }) {
  const navigate = useNavigate()
  const { showError, showSuccess } = useToast()
  const leagueId = league?.id
  const [mine, setMine]       = useState(null) // { available, claims }
  const [pending, setPending] = useState(0)
  const [notPlaying, setNotPlayingState] = useState(true) // hidden until known
  const [hiding, setHiding]   = useState(false)

  const isMember = !!userId && (league?.members || []).some(m => m.userId === userId)
  const hasPlayer = !!userId && (league?.players || []).some(p => p.userId === userId)

  useEffect(() => {
    if (!leagueId || !isMember || hasPlayer) return
    let alive = true
    getMyClaims(leagueId, userId).then(r => { if (alive) setMine(r) }).catch(() => {})
    getNotPlaying(leagueId, userId).then(v => { if (alive) setNotPlayingState(v) }).catch(() => { if (alive) setNotPlayingState(false) })
    return () => { alive = false }
  }, [leagueId, userId, isMember, hasPlayer])

  async function dontPlay() {
    setHiding(true)
    try {
      await setNotPlaying(leagueId, true)
      setNotPlayingState(true)
      showSuccess("Got it, you don't play here", "You can still pick your player from the league's join link")
    } catch (err) {
      showError(err)
    } finally {
      setHiding(false)
    }
  }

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
    // An open request always shows; "Find your player" only if they play.
    if (state.pending || !notPlaying) {
      rows.push(
        <Row
          key="me"
          label={state.pending ? `Waiting for an admin to confirm you're ${state.pending.player.name}` : 'Find your player'}
          sublabel={state.pending ? 'Tap to see or cancel your request' : 'Pick yourself so your matches and stats show on your account'}
          onClick={() => navigate(`/league/${leagueId}/me`)}
        />
      )
    }
    if (!state.pending && !notPlaying) {
      rows.push(
        <Row
          key="dont-play"
          label="I don't play in this league"
          sublabel="Hides this for good"
          trailing={null}
          onClick={hiding ? undefined : dontPlay}
        />
      )
    }
  }
  if (rows.length === 0) return null
  return <GroupCard className={className}>{rows}</GroupCard>
}
