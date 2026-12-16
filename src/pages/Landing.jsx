/**
 * Home screen (rendered by Home.jsx at "/"), in the Marcador style.
 *
 * Signed in: what a player opens the app for comes first — the tournaments
 * being played now, then their leagues (LIVE in words when one is playing),
 * then free play and one row to explore public leagues. Names of leagues and
 * tournaments are Bebas, with a small kicker line above; no icon tiles.
 * Guests: the public leagues to explore, with Log in / Sign up in the top bar.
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
import { joinLeague } from '../services/inviteService'
import { getFreePlays } from '../services/freePlayService'
import AccountButtons from '../components/AccountButtons'
import { MarcadorTitle, MarcadorLabel, MarcadorRow, MarcadorEmpty } from '../components/Marcador'
import { Skeleton } from '../components/ScreenSkeleton'
import {
  BrandLockup, ListCard, NameRow, SectionAction, LiveRow, LeagueTile,
} from '../components/home/HomeParts'
import PublicLeagueList from '../components/home/PublicLeagueList'
import CreateLeagueModal from '../components/home/CreateLeagueModal'
import JoinConfirmModal from '../components/home/JoinConfirmModal'
import { formatWhen, liveTournaments, liveLeagueIds } from '../components/home/homeUtils'

const ROLE_LABEL = { admin: 'Admin', scorer: 'Scorer', member: 'Player' }

function todayLabel() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })
}

function openTournament(navigate, t) {
  navigate(`/league/${t.league.id}/tournament/${t.id}`)
}

/** "Admin · Sydney" — the kicker line of a league row. */
function leagueKicker(l) {
  return [ROLE_LABEL[l.myRole] || 'Player', l.location].filter(Boolean).join(' · ')
}

// ── Sections ──────────────────────────────────────────────────────────────────

/** Tournaments being played now: one list, LIVE in words, names in Bebas. */
function LiveNow({ items, navigate, max = 3 }) {
  if (!items.length) return null
  const shown = items.slice(0, max)
  return (
    <section className="mb-6">
      <MarcadorTitle aside={items.length > shown.length ? `${items.length} live` : null}>Live now</MarcadorTitle>
      <ListCard>
        {shown.map(t => (
          <LiveRow key={t.id} tournament={t} onOpen={() => openTournament(navigate, t)} />
        ))}
      </ListCard>
    </section>
  )
}

function NewButton({ onClick }) {
  return <SectionAction onClick={onClick}>New</SectionAction>
}

// Large screens: league cards, 3 across (2 when the side column is beside them)
const LEAGUE_GRID = 'grid grid-cols-3 xl:grid-cols-2 gap-3'

function MyLeagues({ leagues, liveIds, loading, canCreate, onCreate, navigate, grid }) {
  let body
  if (loading && leagues.length === 0) {
    body = grid ? (
      <div className={LEAGUE_GRID}>
        {[0, 1, 2].map(i => (
          <div key={i} className="bg-surface rounded-[18px] p-4 min-h-[128px] flex flex-col justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-40" />
          </div>
        ))}
      </div>
    ) : (
      <ListCard>
        {[0, 1].map(i => (
          <div key={i} className="py-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-44 mt-2" />
          </div>
        ))}
      </ListCard>
    )
  } else if (leagues.length === 0) {
    body = (
      <MarcadorEmpty
        title="No leagues yet"
        text="Find one near you and join it."
        action={
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="px-6 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-80 hover:opacity-90"
          >
            Explore leagues
          </button>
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
            subtitle={leagueKicker(l)}
            onClick={() => navigate(`/league/${l.id}`)}
          />
        ))}
      </div>
    )
  } else {
    body = (
      <ListCard>
        {leagues.map(l => (
          <NameRow
            key={l.id}
            live={liveIds.has(l.id)}
            kicker={leagueKicker(l)}
            name={l.name}
            onClick={() => navigate(`/league/${l.id}`)}
          />
        ))}
      </ListCard>
    )
  }

  return (
    <section className="mb-6">
      <MarcadorTitle aside={canCreate && <NewButton onClick={onCreate} />}>My leagues</MarcadorTitle>
      {body}
    </section>
  )
}

function FreePlay({ sessions, navigate }) {
  const ordered = [
    ...sessions.filter(s => s.status !== 'finished'),
    ...sessions.filter(s => s.status === 'finished'),
  ]
  const active = ordered.filter(s => s.status !== 'finished')
  const shown = active.length ? active.slice(0, 2) : ordered.slice(0, 1)
  const more = ordered.length - shown.length

  return (
    <section className="mb-6">
      <MarcadorTitle aside={<NewButton onClick={() => navigate('/free-play/new')} />}>Free play</MarcadorTitle>
      <ListCard>
        {shown.length === 0 ? (
          <NameRow
            small
            kicker="Casual games · random teams"
            name="Start a session"
            onClick={() => navigate('/free-play/new')}
          />
        ) : (
          shown.map(s => {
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
        )}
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

/** Kicker + Bebas title at the top of home. */
function HomeTitle({ isLoggedIn, firstName, desktop }) {
  return (
    <div className="min-w-0">
      <MarcadorLabel className="text-dim truncate">
        {isLoggedIn ? todayLabel() : 'Beach volley, scored live'}
      </MarcadorLabel>
      <h1 className={`m-0 mt-1 font-display font-normal leading-none text-text truncate ${desktop ? 'text-[52px]' : 'text-[40px]'}`}>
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
  const navigate = useNavigate()
  const { session, profile, loading: authLoading, isSuperAdmin, canCreateLeague } = useAuth()
  const { showError } = useToast()
  const isLoggedIn = !!session
  const isDesktop = useIsDesktop()

  const [publicLeagues,    setPublicLeagues]    = useState([])
  const [publicLoaded,     setPublicLoaded]     = useState(false)
  const [freePlays,        setFreePlays]        = useState([])
  const [myLeagues,        setMyLeagues]        = useState([])
  const [myLeaguesLoaded,  setMyLeaguesLoaded]  = useState(false)
  const [showCreateLeague, setShowCreateLeague] = useState(false)
  const [joinPending,      setJoinPending]      = useState(null)
  const [joining,          setJoining]          = useState(false)

  useEffect(() => {
    getPublicLeagues()
      .then(setPublicLeagues)
      .catch(console.error)
      .finally(() => setPublicLoaded(true))
  }, [])

  useEffect(() => {
    if (!isLoggedIn) return
    getFreePlays().then(setFreePlays).catch(console.error)
    getMyLeagues()
      .then(setMyLeagues)
      .catch(console.error)
      .finally(() => setMyLeaguesLoaded(true))
  }, [isLoggedIn])

  const joinedIds = useMemo(() => new Set(myLeagues.map(l => l.id)), [myLeagues])
  const live = useMemo(() => liveTournaments(publicLeagues, joinedIds), [publicLeagues, joinedIds])
  const liveIds = useMemo(() => liveLeagueIds(publicLeagues), [publicLeagues])

  const canCreate     = isSuperAdmin || canCreateLeague
  const firstName     = profile?.full_name?.split(' ')[0] || 'there'

  function handleLeagueCreated(newLeague) {
    setMyLeagues(prev => [{ ...newLeague, myRole: 'admin', myRoles: ['admin'] }, ...prev])
    setShowCreateLeague(false)
    navigate(`/league/${newLeague.id}`)
  }

  async function handleJoinConfirm() {
    if (!joinPending) return
    setJoining(true)
    try {
      const { alreadyMember } = await joinLeague(joinPending.id)
      if (!alreadyMember) {
        setMyLeagues(prev => [...prev, { ...joinPending, location: joinPending.city, myRole: 'member', myRoles: ['member'] }])
      }
      setJoinPending(null)
    } catch (err) {
      console.error('Join league failed:', err)
      showError(err, 'Failed to join league. Please try again.')
    } finally {
      setJoining(false)
    }
  }

  if (authLoading) return <SplashScreen />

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
                className="px-3 h-9 text-[15px] font-semibold text-text bg-transparent border-0 cursor-pointer active:opacity-70"
              >
                Log in
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="px-4 h-9 rounded-full text-[15px] font-semibold text-on-accent bg-accent border-0 cursor-pointer active:opacity-80"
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
          <LiveNow items={live} navigate={navigate} max={4} />

          {isLoggedIn ? (
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8 xl:items-start">
              <div className="min-w-0">
                <MyLeagues
                  leagues={myLeagues}
                  liveIds={liveIds}
                  loading={!myLeaguesLoaded}
                  canCreate={canCreate}
                  onCreate={() => setShowCreateLeague(true)}
                  navigate={navigate}
                  grid
                />
              </div>
              <div className="grid grid-cols-2 gap-6 items-start xl:grid-cols-1 xl:gap-0">
                <FreePlay sessions={freePlays} navigate={navigate} />
                <ExploreRow publicCount={publicLeagues.length} navigate={navigate} />
              </div>
            </div>
          ) : (
            <>
              {publicLoaded ? (
                <PublicLeagueList
                  leagues={publicLeagues}
                  onOpen={l => navigate(`/league/${l.id}`)}
                />
              ) : (
                <PublicLeaguesSkeleton />
              )}
            </>
          )}
        </div>
        ) : (
        <div className="px-4 pt-1 pb-8 md:mx-auto md:max-w-[760px]">
          <LiveNow items={live} navigate={navigate} />

          {isLoggedIn ? (
            <>
              <MyLeagues
                leagues={myLeagues}
                liveIds={liveIds}
                loading={!myLeaguesLoaded}
                canCreate={canCreate}
                onCreate={() => setShowCreateLeague(true)}
                navigate={navigate}
              />
              <FreePlay sessions={freePlays} navigate={navigate} />
              <ExploreRow publicCount={publicLeagues.length} navigate={navigate} />
            </>
          ) : (
            <>
              {publicLoaded ? (
                <PublicLeagueList
                  leagues={publicLeagues}
                  onOpen={l => navigate(`/league/${l.id}`)}
                />
              ) : (
                <PublicLeaguesSkeleton />
              )}
            </>
          )}
        </div>
        )}
      </main>
    </div>
    </>
  )
}
