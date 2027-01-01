/**
 * League home (and a tournament page), one line on top when there's something
 * to do about who's who:
 *   - someone outside the league (a visitor, or signed in but not a member)
 *     on a public league: "Do you play here?". A visitor goes to sign up and
 *     comes back to Join league (the invite rides in the confirmation email),
 *     a signed-in outsider joins at once; both end on "Are you one of these?".
 *     Its X hides it for that league on this device (a spectator says no);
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
import { joinLeague } from '../../services/inviteService'
import { refreshLeagueNow } from '../../hooks/useLeague'
import { invitePath, savePendingInvite } from '../../lib/pendingInvite'
import { isPlayHereHidden, hidePlayHere } from '../../lib/playHereHidden'
import { X } from 'lucide-react'

/**
 * `signedIn` says whether there is a session (the profile, and so `userId`,
 * can arrive a moment later). `outsidersOnly` shows just "Do you play here?"
 * (the tournament page; the league home has the rest).
 */
export default function FindMePrompt({ league, userId, signedIn = !!userId, isAdmin, onOpenSettings, outsidersOnly = false, className = 'mb-5' }) {
  const navigate = useNavigate()
  const { showError, showSuccess } = useToast()
  const leagueId = league?.id
  const [mine, setMine]       = useState(null) // { available, claims }
  const [pending, setPending] = useState(0)
  const [notPlaying, setNotPlayingState] = useState(true) // hidden until known
  const [hiding, setHiding]   = useState(false)
  const [joining, setJoining] = useState(false)
  const [, setHiddenNow] = useState(0) // re-render after the X

  const isMember = !!userId && (league?.members || []).some(m => m.userId === userId)
  const hasPlayer = !!userId && (league?.players || []).some(p => p.userId === userId)

  useEffect(() => {
    if (outsidersOnly || !leagueId || !isMember || hasPlayer) return
    let alive = true
    getMyClaims(leagueId, userId).then(r => { if (alive) setMine(r) }).catch(() => {})
    getNotPlaying(leagueId, userId).then(v => { if (alive) setNotPlayingState(v) }).catch(() => { if (alive) setNotPlayingState(false) })
    return () => { alive = false }
  }, [outsidersOnly, leagueId, userId, isMember, hasPlayer])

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
    if (outsidersOnly || !leagueId || !isAdmin) return
    let alive = true
    getPendingClaims(leagueId).then(r => { if (alive) setPending(r.claims.length) }).catch(() => {})
    return () => { alive = false }
  }, [outsidersOnly, leagueId, isAdmin])

  // Outsiders: only public leagues (a private one isn't shown to them), and a
  // signed-in one only once their profile is known, so we know they're out.
  const isPublic = league?.visibility === 'public'
  const isVisitor = !signedIn
  const isOutsider = isPublic && (isVisitor || (!!userId && !isMember)) && !isPlayHereHidden(leagueId)

  function hideHere() {
    hidePlayHere(leagueId)
    setHiddenNow(n => n + 1)
  }

  async function playHere() {
    if (isVisitor) {
      // New here: sign up, confirm the email, then Join league → pick player.
      const join = invitePath(league.inviteCode)
      if (join) savePendingInvite(league.inviteCode)
      navigate(`/signup?next=${encodeURIComponent(join || `/league/${leagueId}`)}`)
      return
    }
    setJoining(true)
    try {
      const { alreadyMember } = await joinLeague(leagueId)
      await refreshLeagueNow(userId, leagueId)
      navigate(`/league/${leagueId}/me`, { state: { justJoined: !alreadyMember } })
    } catch (err) {
      showError(err, 'Could not join the league. Try again.')
      setJoining(false)
    }
  }

  if (isOutsider) {
    return (
      <GroupCard className={className}>
        <div className="flex items-center">
          <div className="flex-1 min-w-0">
            <Row
              label={joining ? 'Joining…' : 'Do you play here?'}
              sublabel="Find your player to see your matches and stats"
              onClick={joining ? undefined : playHere}
            />
          </div>
          <button
            type="button"
            onClick={hideHere}
            disabled={joining}
            aria-label="Hide this on this device"
            className="shrink-0 w-11 h-11 mr-1 flex items-center justify-center rounded-full bg-transparent border-0 text-dim cursor-pointer active:opacity-70 hover:bg-alt/40"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </GroupCard>
    )
  }
  if (outsidersOnly) return null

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
