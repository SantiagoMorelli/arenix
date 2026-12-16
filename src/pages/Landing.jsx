/**
 * Home screen (rendered by Home.jsx at "/").
 *
 * Signed in: greeting as a large title, live tournaments, My leagues (for
 * everyone, not only admins), Free play, then Explore and the offline
 * tournament. Guests: the public leagues to explore, with Log in / Sign up
 * in the top bar (no extra sign-up banner further down).
 *
 * Laptops (lg, next to the side navigation): a dashboard. Greeting on the
 * left of the top bar (the sidebar already shows the logo and, for guests,
 * Log in / Sign up), live tournaments in a row, My leagues as a grid of
 * cards and Free play / More in a side column.
 */
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, WifiOff, Zap } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK } from '../lib/desktop'
import SplashScreen from '../components/SplashScreen'
import { useToast } from '../contexts/ToastContext'
import { getPublicLeagues, getMyLeagues } from '../services/leagueService'
import { joinLeague } from '../services/inviteService'
import { getFreePlays } from '../services/freePlayService'
import AccountButtons from '../components/AccountButtons'
import SectionTitle from '../components/tournament/SectionTitle'
import { Skeleton } from '../components/ScreenSkeleton'
import {
  BrandLockup, LeagueBadge, ListCard, ListRow, IconTile,
  SectionAction, LiveNowCard, LeagueTile,
} from '../components/home/HomeParts'
import PublicLeagueList from '../components/home/PublicLeagueList'
import CreateLeagueModal from '../components/home/CreateLeagueModal'
import JoinConfirmModal from '../components/home/JoinConfirmModal'
import { formatWhen, liveTournaments } from '../components/home/homeUtils'

const ROLE_LABEL = { admin: 'Admin', scorer: 'Scorer', member: 'Player' }

function todayLabel() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })
}

function openTournament(navigate, t) {
  navigate(`/league/${t.league.id}/tournament/${t.id}`)
}

// ── Sections ──────────────────────────────────────────────────────────────────

function LiveNow({ items, navigate, grid }) {
  if (!items.length) return null
  if (grid) {
    return (
      <div className="grid grid-cols-2 gap-3 mb-8">
        {items.slice(0, 4).map(t => (
          <LiveNowCard key={t.id} tournament={t} onOpen={() => openTournament(navigate, t)} />
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2 mb-6">
      {items.slice(0, 2).map(t => (
        <LiveNowCard key={t.id} tournament={t} onOpen={() => openTournament(navigate, t)} />
      ))}
    </div>
  )
}

// Large screens: league cards, 3 across (2 when the side column is beside them)
const LEAGUE_GRID = 'grid grid-cols-3 xl:grid-cols-2 gap-3'

function MyLeagues({ leagues, loading, canCreate, onCreate, navigate, grid }) {
  return (
    <section className="mb-6">
      <SectionTitle aside={canCreate && <SectionAction icon={<Plus size={17} />} onClick={onCreate}>New</SectionAction>}>
        My leagues
      </SectionTitle>
      {loading && leagues.length === 0 && grid ? (
        <div className={LEAGUE_GRID}>
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-surface rounded-[18px] p-4 min-h-[136px] flex flex-col justify-between">
              <Skeleton className="w-11 h-11" rounded="rounded-[12px]" />
              <div><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-20 mt-2" /></div>
            </div>
          ))}
        </div>
      ) : loading && leagues.length === 0 ? (
        <ListCard>
          {[0, 1].map(i => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 min-h-[64px]">
              <Skeleton className="w-10 h-10" rounded="rounded-[12px]" />
              <div className="flex-1"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-24 mt-2" /></div>
            </div>
          ))}
        </ListCard>
      ) : leagues.length === 0 ? (
        <div className="bg-surface rounded-[18px] px-5 py-6 text-center">
          <div className="text-[16px] font-semibold text-text">You're not in a league yet</div>
          <div className="text-[14px] text-dim mt-1 mb-4">Find one near you and join it.</div>
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="px-5 h-11 rounded-full bg-accent text-white text-[15px] font-semibold border-0 cursor-pointer active:opacity-80 hover:opacity-90"
          >
            Explore leagues
          </button>
        </div>
      ) : grid ? (
        <div className={LEAGUE_GRID}>
          {leagues.map(l => (
            <LeagueTile
              key={l.id}
              league={l}
              onClick={() => navigate(`/league/${l.id}`)}
              subtitle={[ROLE_LABEL[l.myRole] || 'Player', l.location].filter(Boolean).join(' · ')}
            />
          ))}
        </div>
      ) : (
        <ListCard>
          {leagues.map(l => (
            <ListRow
              key={l.id}
              onClick={() => navigate(`/league/${l.id}`)}
              leading={<LeagueBadge league={l} />}
              title={l.name}
              subtitle={[ROLE_LABEL[l.myRole] || 'Player', l.location].filter(Boolean).join(' · ')}
            />
          ))}
        </ListCard>
      )}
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
      <SectionTitle aside={<SectionAction icon={<Plus size={17} />} onClick={() => navigate('/free-play/new')}>New</SectionAction>}>
        Free play
      </SectionTitle>
      <ListCard>
        {shown.length === 0 ? (
          <ListRow
            onClick={() => navigate('/free-play/new')}
            leading={<IconTile icon={<Zap size={20} />} tone="free" />}
            title="Start a free play session"
            subtitle="Casual games, random teams, stats"
          />
        ) : (
          shown.map(s => (
            <ListRow
              key={s.id}
              onClick={() => navigate(`/free-play/${s.id}`)}
              leading={<IconTile icon={<Zap size={20} />} tone={s.status === 'finished' ? 'dim' : 'free'} />}
              title={s.name || 'Free play'}
              subtitle={`${formatWhen(s.created_at)} · ${s.status === 'finished' ? 'Finished' : 'In progress'}`}
            />
          ))
        )}
        {more > 0 && (
          <button
            type="button"
            onClick={() => navigate('/free-play')}
            className="w-full h-12 text-[15px] font-semibold text-free bg-transparent border-0 cursor-pointer active:bg-alt/60 hover:bg-alt/60"
          >
            See all {ordered.length}
          </button>
        )}
      </ListCard>
    </section>
  )
}

function OfflineRow({ navigate }) {
  return (
    <ListRow
      onClick={() => navigate('/local')}
      leading={<IconTile icon={<WifiOff size={19} />} tone="dim" />}
      title="Tournament without signal"
      subtitle="Runs on this phone, no account needed"
    />
  )
}

function MoreSection({ publicCount, navigate }) {
  return (
    <section>
      <SectionTitle>More</SectionTitle>
      <ListCard>
        <ListRow
          onClick={() => navigate('/explore')}
          leading={<IconTile icon={<Search size={19} />} tone="accent" />}
          title="Explore leagues"
          subtitle={publicCount ? `${publicCount} public leagues` : 'Public leagues and tournaments'}
        />
        <OfflineRow navigate={navigate} />
      </ListCard>
    </section>
  )
}

/** Placeholder while the public leagues load (same shape as Explore's). */
function PublicLeaguesSkeleton() {
  return (
    <>
      <Skeleton className="h-11 w-full mb-3 lg:max-w-[480px] lg:mb-4" rounded="rounded-[12px]" />
      <Skeleton className="h-[260px] w-full lg:h-[150px]" rounded="rounded-[18px]" />
    </>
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
        <div className="min-w-0">
          <div className="text-[14px] font-medium text-dim">
            {isLoggedIn ? todayLabel() : 'Beach volley, scored live'}
          </div>
          <h1 className="m-0 text-[34px] font-bold tracking-tight leading-tight text-text truncate">
            {isLoggedIn ? `Hi, ${firstName}` : 'Explore leagues'}
          </h1>
        </div>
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
                className="px-4 h-9 rounded-full text-[15px] font-semibold text-white bg-accent border-0 cursor-pointer active:opacity-80"
              >
                Sign up
              </button>
            </div>
          )}
        </div>

        {/* ── Large title ── */}
        <div className="mt-3">
          <div className="text-[14px] font-medium text-dim">
            {isLoggedIn ? todayLabel() : 'Beach volley, scored live'}
          </div>
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text">
            {isLoggedIn ? `Hi, ${firstName}` : 'Explore leagues'}
          </h1>
        </div>
      </div>
      )}

      <main className="screen__body">
        {isDesktop ? (
        <div className={`${DESK} pt-2 pb-10`}>
          <LiveNow items={live} navigate={navigate} grid />

          {isLoggedIn ? (
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8 xl:items-start">
              <div className="min-w-0">
                <MyLeagues
                  leagues={myLeagues}
                  loading={!myLeaguesLoaded}
                  canCreate={canCreate}
                  onCreate={() => setShowCreateLeague(true)}
                  navigate={navigate}
                  grid
                />
              </div>
              <div className="grid grid-cols-2 gap-6 items-start xl:grid-cols-1 xl:gap-0">
                <FreePlay sessions={freePlays} navigate={navigate} />
                <MoreSection publicCount={publicLeagues.length} navigate={navigate} />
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
              <ListCard className="mt-6 max-w-[420px]">
                <OfflineRow navigate={navigate} />
              </ListCard>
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
                loading={!myLeaguesLoaded}
                canCreate={canCreate}
                onCreate={() => setShowCreateLeague(true)}
                navigate={navigate}
              />
              <FreePlay sessions={freePlays} navigate={navigate} />
              <MoreSection publicCount={publicLeagues.length} navigate={navigate} />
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
              <ListCard className="mt-6">
                <OfflineRow navigate={navigate} />
              </ListCard>
            </>
          )}
        </div>
        )}
      </main>
    </div>
    </>
  )
}
