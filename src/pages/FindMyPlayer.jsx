/**
 * FindMyPlayer — "Are you one of these?" after joining a league.
 *
 * A member picks the player that is them (the league's players without an
 * account); an admin confirms it in League settings, since it hands them
 * that player's matches and Elo. If they aren't on the list they add their
 * own player right away. That player joins no tournament: only the
 * organiser puts players in tournaments.
 *
 * Reached from JoinLeague right after "Join league", and from the league
 * home card. Until the player_claims SQL is applied it just goes on to the
 * league.
 */
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useLeague, refreshLeagueNow } from '../hooks/useLeague'
import SplashScreen from '../components/SplashScreen'
import { PageNav, BigButton, Sheet, TextField, GroupCard, Row } from '../components/mixto/MixtoParts'
import { DESK_NARROW } from '../lib/desktop'
import { playerClaimState, filterClaimable, cleanOwnPlayerName, OWN_PLAYER_NAME_MAX } from '../lib/playerClaims'
import { getMyClaims, claimPlayer, createOwnPlayer, cancelClaim, setNotPlaying } from '../services/playerClaimService'

const NAV_COLUMN = 'md:mx-auto md:w-full md:max-w-[680px] lg:max-w-[712px] lg:pt-2'
const SEARCH_FROM = 8 // show the search box from this many players

function Screen({ kicker, kickerTone = 'dim', title, body, children, onBack }) {
  const color = { accent: 'text-accent', success: 'text-success', error: 'text-error' }[kickerTone] || 'text-dim'
  return (
    <div className="screen bg-bg text-text">
      <div className={NAV_COLUMN}><PageNav onBack={onBack} /></div>
      <main className="screen__body">
        <div className={`px-4 pt-1 pb-10 ${DESK_NARROW}`}>
          {kicker && <div className={`text-[12px] font-semibold tracking-[0.08em] uppercase mb-1 ${color}`}>{kicker}</div>}
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text break-words">{title}</h1>
          {body && <p className="m-0 mt-2 text-[15px] text-dim leading-relaxed">{body}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  )
}

export default function FindMyPlayer() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { session, profile } = useAuth()
  const { showError, showSuccess } = useToast()
  const userId = session?.user?.id || null
  const justJoined = !!location.state?.justJoined

  const { league, loading } = useLeague(id)
  const [claims, setClaims]       = useState(null)  // null = loading
  const [available, setAvailable] = useState(true)
  const [query, setQuery]         = useState('')
  const [picked, setPicked]       = useState(null)  // player to confirm
  const [addOpen, setAddOpen]     = useState(false)
  const [ownName, setOwnName]     = useState('')
  const [busy, setBusy]           = useState(false)

  const goLeague = () => navigate(`/league/${id}`, { replace: true })

  async function loadClaims() {
    try {
      const res = await getMyClaims(id, userId)
      setAvailable(res.available)
      setClaims(res.claims)
    } catch {
      setAvailable(true)
      setClaims([])
    }
  }
  useEffect(() => {
    if (!userId) return
    let alive = true
    getMyClaims(id, userId)
      .then(res => { if (alive) { setAvailable(res.available); setClaims(res.claims) } })
      .catch(() => { if (alive) setClaims([]) })
    return () => { alive = false }
  }, [id, userId])

  // Not set up yet (SQL not applied): nothing to choose here.
  useEffect(() => {
    if (!available) navigate(`/league/${id}`, { replace: true })
  }, [available, id, navigate])

  const state = useMemo(() => playerClaimState({
    userId,
    members: league?.members || [],
    players: league?.players || [],
    claims: claims || [],
  }), [userId, league, claims])

  const shown = useMemo(() => filterClaimable(state.claimable, query), [state.claimable, query])

  async function refreshAll() {
    await Promise.all([refreshLeagueNow(userId, id), loadClaims()])
  }

  async function sendClaim() {
    if (!picked) return
    setBusy(true)
    try {
      await claimPlayer(picked.id)
      clearNotPlaying()
      setPicked(null)
      await loadClaims()
      showSuccess('Request sent')
    } catch (err) {
      showError(err)
    } finally {
      setBusy(false)
    }
  }

  async function addMe() {
    const name = cleanOwnPlayerName(ownName)
    if (!name) return
    setBusy(true)
    try {
      await createOwnPlayer(id, name)
      clearNotPlaying()
      setAddOpen(false)
      await refreshAll()
      showSuccess(`You're in as ${name}`)
    } catch (err) {
      showError(err)
    } finally {
      setBusy(false)
    }
  }

  // Picking a player undoes an earlier "I don't play here" (best effort).
  function clearNotPlaying() {
    setNotPlaying(id, false).catch(() => {})
  }

  async function dontPlay() {
    setBusy(true)
    try {
      await setNotPlaying(id, true)
      showSuccess("Got it, you don't play here")
      goLeague()
    } catch (err) {
      showError(err)
      setBusy(false)
    }
  }

  async function withdraw() {
    if (!state.pending) return
    setBusy(true)
    try {
      await cancelClaim(state.pending.claim.id)
      await loadClaims()
    } catch (err) {
      showError(err)
    } finally {
      setBusy(false)
    }
  }

  if (loading || claims === null || !league) return <SplashScreen message="Opening the league…" />

  if (!state.isMember) {
    return (
      <Screen onBack={goLeague} kicker={league.name} title="Join the league first"
        body="Open the league's join link to become a member, then come back here.">
        <BigButton onClick={goLeague}>Go to league</BigButton>
      </Screen>
    )
  }

  if (state.myPlayer) {
    return (
      <Screen onBack={goLeague} kicker={justJoined ? "You're in" : league.name} kickerTone={justJoined ? 'success' : 'dim'}
        title={`You're ${state.myPlayer.name}`}
        body="Your matches and stats in this league show on your account.">
        <BigButton onClick={goLeague}>Go to league</BigButton>
      </Screen>
    )
  }

  if (state.pending) {
    return (
      <Screen onBack={goLeague} kicker="Waiting for an admin" kickerTone="accent"
        title={`You asked to be ${state.pending.player.name}`}
        body={`An admin of ${league.name} confirms it. Then that player's matches and stats show on your account.`}>
        <div className="flex flex-col gap-2">
          <BigButton onClick={goLeague}>Go to league</BigButton>
          <BigButton variant="soft" onClick={withdraw} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel request'}</BigButton>
        </div>
      </Screen>
    )
  }

  // Pick yourself
  const openAdd = () => { setOwnName(profile?.full_name || ''); setAddOpen(true) }
  const canAdd = !!cleanOwnPlayerName(ownName) && !busy

  return (
    <Screen
      onBack={goLeague}
      kicker={justJoined ? `You're in · ${league.name}` : league.name}
      kickerTone={justJoined ? 'success' : 'dim'}
      title="Are you one of these?"
      body={state.lastRejected
        ? `An admin said you're not ${state.lastRejected.name}. Pick yourself again, or add yourself if you're not on the list.`
        : 'Pick yourself so your matches and stats show on your account. An admin confirms it.'}
    >
      {state.claimable.length >= SEARCH_FROM && (
        <TextField
          className="mb-3"
          placeholder="Search your name"
          value={query}
          onChange={e => setQuery(e.target.value)}
          aria-label="Search your name"
        />
      )}

      {state.claimable.length === 0 ? (
        <p className="m-0 mb-4 text-[15px] text-dim">Every player here already has an account.</p>
      ) : shown.length === 0 ? (
        <p className="m-0 mb-4 text-[15px] text-dim">No player with that name.</p>
      ) : (
        <GroupCard className="mb-4">
          {shown.map(p => (
            <Row key={p.id} label={p.name} onClick={() => setPicked(p)} />
          ))}
        </GroupCard>
      )}

      <div className="flex flex-col gap-2">
        <BigButton variant="soft" onClick={openAdd}>I&apos;m not on the list</BigButton>
        <BigButton variant="soft" onClick={dontPlay} disabled={busy}>I don&apos;t play in this league</BigButton>
        <button
          type="button"
          onClick={goLeague}
          className="h-11 bg-transparent border-0 text-[15px] font-semibold text-dim cursor-pointer"
        >
          Skip for now
        </button>
      </div>

      <Sheet open={!!picked} title={picked ? `Are you ${picked.name}?` : ''} onClose={() => !busy && setPicked(null)}>
        <p className="m-0 mb-5 text-[15px] text-dim leading-relaxed">
          An admin of {league.name} confirms it. Then {picked?.name}&apos;s matches and stats show on your account.
        </p>
        <div className="flex flex-col gap-2">
          <BigButton onClick={sendClaim} disabled={busy}>{busy ? 'Sending…' : 'Yes, that’s me'}</BigButton>
          <BigButton variant="soft" onClick={() => setPicked(null)} disabled={busy}>Cancel</BigButton>
        </div>
      </Sheet>

      <Sheet open={addOpen} title="Add me to the league" onClose={() => !busy && setAddOpen(false)}>
        <TextField
          label="Your name in the league"
          value={ownName}
          maxLength={OWN_PLAYER_NAME_MAX}
          onChange={e => setOwnName(e.target.value)}
          hint="This doesn't put you in a tournament. The organiser does that."
        />
        <div className="mt-5 flex flex-col gap-2">
          <BigButton onClick={addMe} disabled={!canAdd}>{busy ? 'Adding…' : 'Add me'}</BigButton>
          <BigButton variant="soft" onClick={() => setAddOpen(false)} disabled={busy}>Cancel</BigButton>
        </div>
      </Sheet>
    </Screen>
  )
}
