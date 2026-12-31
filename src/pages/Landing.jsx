/**
 * Home screen (rendered by Home.jsx at "/"), in the Marcador style.
 *
 * Signed in: what a player opens the app for comes first — a tournament of
 * one of their leagues being played now, then their leagues (LIVE in words
 * when one is playing), then live tournaments of other leagues, free play
 * and one row to explore public leagues. With no league yet, the live
 * tournaments lead and one card points to Explore or an invite link.
 * Names of leagues and tournaments are Bebas, with a small kicker line
 * above; no icon tiles. Guests: the public leagues to explore, with Log in /
 * Sign up in the top bar.
 *
 * My leagues show as soon as they arrive; the live tournaments come in when
 * the public list does. Both lists are kept on the phone (lib/homeCache), so
 * a return to Home paints them at once and refreshes them behind the scenes,
 * and nothing jumps under the thumb.
 *
 * Laptops (lg, next to the side navigation): the greeting on the left of the
 * top bar, live tournaments, My leagues as a grid of cards and Free play /
 * Explore in a side column.
 */
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK } from '../lib/desktop'
import SplashScreen from '../components/SplashScreen'
import { useToast } from '../contexts/ToastContext'
import { getPublicLeagues, getMyLeagues } from '../services/leagueService'
import { readMyLeagues, saveMyLeagues, readPublicLeagues, savePublicLeagues } from '../lib/homeCache'
import { joinLeague } from '../services/inviteService'
import { getFreePlays } from '../services/freePlayService'
import { FREE_PLAY_ENABLED } from '../lib/features'
import AccountButtons from '../components/AccountButtons'
import { MarcadorTitle, MarcadorLabel, MarcadorRow, MarcadorEmpty } from '../components/Marcador'
import { Skeleton } from '../components/ScreenSkeleton'
import {
  BrandLockup, ListCard, NameRow, SectionAction, LiveRow, LeagueTile, LeagueRow,
} from '../components/home/HomeParts'
import PublicLeagueList from '../components/home/PublicLeagueList'
import CreateLeagueModal from '../components/home/CreateLeagueModal'
import JoinConfirmModal from '../components/home/JoinConfirmModal'
import { formatWhen, liveTournaments, liveLeagueIds, playersLabel } from '../components/home/homeUtils'

// Every member plays, so only the roles that add something are shown.
const ROLE_LABEL = { admin: 'Admin', scorer: 'Scorer' }

function openTournament(navigate, t) {
  navigate(`/league/${t.league.id}/tournament/${t.id}`)
}

/** "Admin · Sydney · 24 players" — the dim facts under a league's name. */
function leagueInfo(l) {
  return [ROLE_LABEL[l.myRole], l.location, playersLabel(l.playerCount)].filter(Boolean).join(' · ')
}

// ── Sections ──────────────────────────────────────────────────────────────────

/**
 * Tournaments being played now: one list, LIVE in words, names in Bebas.
 * More than `max` → "See all" opens Explore, where live leagues come first.
 */
function LiveNow({ title = 'Live now', items, navigate, max = 3 }) {
  if (!items.length) return null
  const shown = items.slice(0, max)
  const more = items.length > shown.length
  return (
    <section className="mb-6">
      <MarcadorTitle aside={more ? <SectionAction onClick={() => navigate('/explore')}>See all {items.length}</SectionAction> : null}>
        {title}
      </MarcadorTitle>
      <ListCard>
        {shown.map(t => (
          <LiveRow key={t.id} tournament={t} onOpen={() => openTournament(navigate, t)} />
        ))}
      </ListCard>
    </section>
  )
}

/** Plain-words error card with a Retry button. */
function LoadError({ title, onRetry }) {
  return (
    <MarcadorEmpty
      title={title}
      text="Check your connection and try again."
      action={
        <button
          type="button"
          onClick={onRetry}
          className="px-6 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-80 hover:opacity-90"
        >
          Retry
        </button>
      }
    />
  )
}

function NewButton({ onClick }) {
  return <SectionAction onClick={onClick}>New</SectionAction>
}

// Large screens: league cards, 3 across (2 when the side column is beside them)
const LEAGUE_GRID = 'grid grid-cols-3 xl:grid-cols-2 gap-3'

function MyLeagues({ leagues, liveIds, loading, error, onRetry, canCreate, onCreate, navigate, grid }) {
  let body
  if (error && leagues.length === 0) {
    body = <LoadError title="Couldn't load your leagues" onRetry={onRetry} />
  } else if (loading && leagues.length === 0) {
    body = grid ? (
      <div className={LEAGUE_GRID}>
        {[0, 1, 2].map(i => (
          <div key={i} className="bg-surface rounded-[18px] p-4 min-h-[136px] flex flex-col justify-between">
            <Skeleton className="h-11 w-11" rounded="rounded-full" />
            <Skeleton className="h-7 w-40" />
          </div>
        ))}
      </div>
    ) : (
      <ListCard>
        {[0, 1].map(i => (
          <div key={i} className="py-3 flex items-center gap-3">
            <Skeleton className="h-11 w-11 shrink-0" rounded="rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-6 w-44" />
              <Skeleton className="h-3 w-28 mt-2" />
            </div>
          </div>
        ))}
      </ListCard>
    )
  } else if (leagues.length === 0) {
    // First visit after signing up: organisers come to create a league, so
    // that is the big button; players get to theirs from the link they got.
    body = (
      <MarcadorEmpty
        title="No leagues yet"
        text={canCreate
          ? 'Create your league to run tournaments. Playing in one? Open the link your organiser sent you.'
          : 'Find one in Explore, or open the invite link your league admin sent you.'}
        action={
          <div className="flex flex-col items-center gap-1">
            {canCreate && (
              <button
                type="button"
                onClick={onCreate}
                className="px-6 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-80 hover:opacity-90"
              >
                Create your league
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className={canCreate
                ? 'px-4 h-11 text-[15px] font-semibold text-text bg-transparent border-0 cursor-pointer active:opacity-70'
                : 'px-6 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-80 hover:opacity-90'}
            >
              Explore leagues
            </button>
          </div>
        }
      />
    )
  } else if (grid) {
    body = (
      <div className={LEAGUE_GRID}>
        {leagues.map(l => (
          <LeagueTile
            key={l.id}
            league={l}
            live={liveIds.has(l.id)}
            info={leagueInfo(l)}
            onClick={() => navigate(`/league/${l.id}`)}
          />
        ))}
      </div>
    )
  } else {
    body = (
      <ListCard>
        {leagues.map(l => (
          <LeagueRow
            key={l.id}
            league={l}
            live={liveIds.has(l.id)}
            info={leagueInfo(l)}
            onClick={() => navigate(`/league/${l.id}`)}
          />
        ))}
      </ListCard>
    )
  }

  return (
    <section className="mb-6">
      <MarcadorTitle aside={canCreate && leagues.length > 0 && <NewButton onClick={onCreate} />}>My leagues</MarcadorTitle>
      {body}
    </section>
  )
}

function FreePlay({ sessions, loading, navigate }) {
  const ordered = [
    ...sessions.filter(s => s.status !== 'finished'),
    ...sessions.filter(s => s.status === 'finished'),
  ]
  const active = ordered.filter(s => s.status !== 'finished')
  const shown = active.length ? active.slice(0, 2) : ordered.slice(0, 1)
  const more = ordered.length - shown.length

  let rows
  if (loading && sessions.length === 0) {
    rows = (
      <div className="py-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-6 w-40 mt-2" />
      </div>
    )
  } else if (shown.length === 0) {
    rows = (
      <NameRow
        small
        kicker="Casual games · random teams"
        name="Start a session"
        onClick={() => navigate('/free-play/new')}
      />
    )
  } else {
    rows = shown.map(s => {
      const finished = s.status === 'finished'
      return (
        <NameRow
          key={s.id}
          small
          kicker={[finished ? 'Finished' : 'In progress', formatWhen(s.created_at)].filter(Boolean).join(' · ')}
          kickerTone={finished ? 'dim' : 'free'}
          name={s.name || 'Free play'}
          onClick={() => navigate(`/free-play/${s.id}`)}
        />
      )
    })
  }

  return (
    <section className="mb-6">
      {/* With no session the row below is the way in, so no second "New" */}
      <MarcadorTitle aside={sessions.length > 0 && <NewButton onClick={() => navigate('/free-play/new')} />}>Free play</MarcadorTitle>
      <ListCard>
        {rows}
        {more > 0 && (
          <button
            type="button"
            onClick={() => navigate('/free-play')}
            className="w-full h-12 text-left text-[15px] font-semibold text-accent bg-transparent border-0 cursor-pointer active:opacity-70"
          >
            See all {ordered.length}
          </button>
        )}
      </ListCard>
    </section>
  )
}

/** One line to the public leagues, at the bottom of home. */
function ExploreRow({ publicCount, navigate }) {
  return (
    <div className="flex flex-col border-b border-line">
      <MarcadorRow
        label="Explore leagues"
        aside={publicCount ? `${publicCount} public` : null}
        onClick={() => navigate('/explore')}
      />
    </div>
  )
}

/** Placeholder while the public leagues load (same shape as Explore's). */
function PublicLeaguesSkeleton() {
  return (
    <>
      <Skeleton className="h-12 w-full mb-3 lg:max-w-[480px] lg:mb-4" rounded="rounded-[14px]" />
      <Skeleton className="h-[260px] w-full lg:h-[150px]" rounded="rounded-[18px]" />
    </>
  )
}

/** Bebas title at the top of home (guests also get the one-line pitch above it). */
function HomeTitle({ isLoggedIn, firstName, desktop }) {
  return (
    <div className="min-w-0">
      {!isLoggedIn && <MarcadorLabel className="text-dim truncate mb-1">Beach volley, scored live</MarcadorLabel>}
      <h1 className={`m-0 font-display font-normal leading-none text-text truncate ${desktop ? 'text-[52px]' : 'text-[40px]'}`}>
        {isLoggedIn ? `Hi, ${firstName}` : 'Explore leagues'}
      </h1>
    </div>
  )
}

/**
 * Laptop top bar: the greeting as the page title with the bell and avatar on
 * the right. The logo (and guests' Log in / Sign up) are in the side navigation.
 */
function DesktopTop({ isLoggedIn, firstName }) {
  return (
    <div className="screen__top bg-bg pt-6 pb-4">
      <div className={`${DESK} flex items-end justify-between gap-6`}>
        <HomeTitle isLoggedIn={isLoggedIn} firstName={firstName} desktop />
        {isLoggedIn && (
          <div className="shrink-0 pb-1">
            <AccountButtons />
          </div>
        )}
      </div>
    </div>
  )
}

// ── Landing page ──────────────────────────────────────────────────────────────

export default function Landing() {
  const { session, loading: authLoading } = useAuth()
  if (authLoading) return <SplashScreen />
  // Keyed by account: the saved lists below are read once per user.
  return <LandingContent key={session?.user?.id ?? 'guest'} />
}

function LandingContent() {
  const navigate = useNavigate()
  const { session, profile } = useAuth()
  const { showError } = useToast()
  const isLoggedIn = !!session
  const userId = session?.user?.id
  const isDesktop = useIsDesktop()

  // Saved lists paint at once; the fetches below replace them.
  const [cachedPublic] = useState(readPublicLeagues)
  const [cachedMine]   = useState(() => readMyLeagues(userId))

  const [publicLeagues,    setPublicLeagues]    = useState(cachedPublic ?? [])
  const [publicLoaded,     setPublicLoaded]     = useState(!!cachedPublic)
  const [publicError,      setPublicError]      = useState(false)
  const [freePlays,        setFreePlays]        = useState([])
  const [freePlaysLoaded,  setFreePlaysLoaded]  = useState(false)
  const [myLeagues,        setMyLeagues]        = useState(cachedMine ?? [])
  const [myLeaguesLoaded,  setMyLeaguesLoaded]  = useState(!!cachedMine)
  const [myLeaguesError,   setMyLeaguesError]   = useState(false)
  // Bumped by Retry to fetch the lists again.
  const [reloadKey,        setReloadKey]        = useState(0)
  const [showCreateLeague, setShowCreateLeague] = useState(false)
  const [joinPending,      setJoinPending]      = useState(null)
  const [joining,          setJoining]          = useState(false)

  useEffect(() => {
    getPublicLeagues()
      .then(list => { setPublicLeagues(list); savePublicLeagues(list) })
      .catch(err => { console.error(err); setPublicError(true) })
      .finally(() => setPublicLoaded(true))
  }, [reloadKey])

  useEffect(() => {
    if (!userId) return
    if (FREE_PLAY_ENABLED) {
      getFreePlays()
        .then(setFreePlays)
        .catch(console.error)
        .finally(() => setFreePlaysLoaded(true))
    }
    getMyLeagues()
      .then(list => { setMyLeagues(list); saveMyLeagues(userId, list) })
      .catch(err => { console.error(err); setMyLeaguesError(true) })
      .finally(() => setMyLeaguesLoaded(true))
  }, [userId, reloadKey])

  function retry() {
    setPublicError(false)
    setPublicLoaded(false)
    setMyLeaguesError(false)
    setMyLeaguesLoaded(false)
    setReloadKey(k => k + 1)
  }

  const joinedIds = useMemo(() => new Set(myLeagues.map(l => l.id)), [myLeagues])
  const live = useMemo(() => liveTournaments(publicLeagues, joinedIds), [publicLeagues, joinedIds])
  const liveIds = useMemo(() => liveLeagueIds(publicLeagues), [publicLeagues])

  // My leagues show as soon as they are in, without waiting for the public
  // list. The live tournaments need both lists (to split them into the
  // player's own leagues, on top, and the rest, under My leagues). With no
  // league yet, every live tournament leads the page.
  const myLeaguesLoading = isLoggedIn && !myLeaguesLoaded
  const liveReady = publicLoaded && (!isLoggedIn || myLeaguesLoaded)
  const hasLeagues  = myLeagues.length > 0
  const myLive      = hasLeagues ? live.filter(t => t.joined) : live
  const otherLive   = hasLeagues ? live.filter(t => !t.joined) : []

  // Anyone signed in can create a league; the cap is on tournaments.
  const canCreate     = isLoggedIn
  const firstName     = profile?.full_name?.split(' ')[0] || 'there'

  function handleLeagueCreated(newLeague) {
    const next = [{ ...newLeague, myRole: 'admin', myRoles: ['admin'] }, ...myLeagues]
    setMyLeagues(next)
    saveMyLeagues(userId, next)
    setShowCreateLeague(false)
    navigate(`/league/${newLeague.id}`)
  }

  async function handleJoinConfirm() {
    if (!joinPending) return
    setJoining(true)
    try {
      const { alreadyMember } = await joinLeague(joinPending.id)
      if (!alreadyMember) {
        const next = [...myLeagues, { ...joinPending, location: joinPending.city, myRole: 'member', myRoles: ['member'] }]
        setMyLeagues(next)
        saveMyLeagues(userId, next)
      }
      setJoinPending(null)
    } catch (err) {
      console.error('Join league failed:', err)
      showError(err, 'Failed to join league. Please try again.')
    } finally {
      setJoining(false)
    }
  }

  // The empty My leagues card already leads to Explore, so no second row then.
  const showExploreRow = hasLeagues || myLeaguesLoading || myLeaguesError

  function myLeaguesSection(grid) {
    return (
      <MyLeagues
        leagues={myLeagues}
        liveIds={liveIds}
        loading={myLeaguesLoading}
        error={myLeaguesError}
        onRetry={retry}
        canCreate={canCreate}
        onCreate={() => setShowCreateLeague(true)}
        navigate={navigate}
        grid={grid}
      />
    )
  }

  let guestLeagues
  if (!publicLoaded) guestLeagues = <PublicLeaguesSkeleton />
  else if (publicError && publicLeagues.length === 0) guestLeagues = <LoadError title="Couldn't load leagues" onRetry={retry} />
  else guestLeagues = <PublicLeagueList leagues={publicLeagues} onOpen={l => navigate(`/league/${l.id}`)} />

  return (
    <>
    {showCreateLeague && (
      <CreateLeagueModal onClose={() => setShowCreateLeague(false)} onCreated={handleLeagueCreated} />
    )}
    {joinPending && (
      <JoinConfirmModal
        league={joinPending}
        onClose={() => setJoinPending(null)}
        onConfirm={handleJoinConfirm}
        joining={joining}
      />
    )}

    <div className="screen bg-bg text-text">
      {isDesktop ? (
        <DesktopTop isLoggedIn={isLoggedIn} firstName={firstName} />
      ) : (
      <div className="screen__top bg-bg px-4 pt-2 pb-3 md:mx-auto md:w-full md:max-w-[760px]">

        {/* ── Brand bar ── */}
        <div className="flex items-center justify-between h-12">
          <BrandLockup />
          {isLoggedIn ? (
            <AccountButtons />
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/login')}
                className="px-3 h-11 text-[15px] font-semibold text-text bg-transparent border-0 cursor-pointer active:opacity-70"
              >
                Log in
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="px-5 h-11 rounded-full text-[15px] font-semibold text-on-accent bg-accent border-0 cursor-pointer active:opacity-80"
              >
                Sign up
              </button>
            </div>
          )}
        </div>

        {/* ── Large title ── */}
        <div className="mt-3">
          <HomeTitle isLoggedIn={isLoggedIn} firstName={firstName} />
        </div>
      </div>
      )}

      <main className="screen__body">
        {isDesktop ? (
        <div className={`${DESK} pt-2 pb-10`}>
          {liveReady && <LiveNow items={myLive} navigate={navigate} max={4} />}

          {isLoggedIn ? (
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8 xl:items-start">
              <div className="min-w-0">
                {myLeaguesSection(true)}
                {liveReady && <LiveNow title="Live in other leagues" items={otherLive} navigate={navigate} max={4} />}
              </div>
              <div className={`grid ${FREE_PLAY_ENABLED ? 'grid-cols-2' : 'grid-cols-1'} gap-6 items-start xl:grid-cols-1 xl:gap-0`}>
                {FREE_PLAY_ENABLED && <FreePlay sessions={freePlays} loading={!freePlaysLoaded} navigate={navigate} />}
                {showExploreRow && <ExploreRow publicCount={publicLeagues.length} navigate={navigate} />}
              </div>
            </div>
          ) : guestLeagues}
        </div>
        ) : (
        <div className="px-4 pt-1 pb-8 md:mx-auto md:max-w-[760px]">
          {liveReady && <LiveNow items={myLive} navigate={navigate} />}

          {isLoggedIn ? (
            <>
              {myLeaguesSection(false)}
              {liveReady && <LiveNow title="Live in other leagues" items={otherLive} navigate={navigate} />}
              {FREE_PLAY_ENABLED && <FreePlay sessions={freePlays} loading={!freePlaysLoaded} navigate={navigate} />}
              {showExploreRow && <ExploreRow publicCount={publicLeagues.length} navigate={navigate} />}
            </>
          ) : guestLeagues}
        </div>
        )}
      </main>
    </div>
    </>
  )
}
