/**
 * Home screen (rendered by Home.jsx at "/").
 *
 * Signed in: greeting as a large title, live tournaments, My leagues (for
 * everyone, not only admins), Free play, then Explore and the offline
 * tournament. Guests: the public leagues to explore, with Log in / Sign up
 * in the top bar (no extra sign-up banner further down).
 */
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Plus, Search, WifiOff, Zap } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import SplashScreen from '../components/SplashScreen'
import { useToast } from '../contexts/ToastContext'
import { getPublicLeagues, getMyLeagues } from '../services/leagueService'
import { joinLeague } from '../services/inviteService'
import { getFreePlays } from '../services/freePlayService'
import {
  getMyNotifications,
  markAllRead,
  subscribeToNotifications,
  isNotifAllowed,
} from '../services/notificationService'
import NotificationPanel from '../components/NotificationPanel'
import NotificationToast from '../components/NotificationToast'
import SectionTitle from '../components/tournament/SectionTitle'
import { Skeleton } from '../components/ScreenSkeleton'
import {
  BrandLockup, UserAvatar, LeagueBadge, ListCard, ListRow, IconTile,
  SectionAction, LiveNowCard,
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

function LiveNow({ items, navigate }) {
  if (!items.length) return null
  return (
    <div className="flex flex-col gap-2 mb-6">
      {items.slice(0, 2).map(t => (
        <LiveNowCard key={t.id} tournament={t} onOpen={() => openTournament(navigate, t)} />
      ))}
    </div>
  )
}

function MyLeagues({ leagues, loading, canCreate, onCreate, navigate }) {
  return (
    <section className="mb-6">
      <SectionTitle aside={canCreate && <SectionAction icon={<Plus size={17} />} onClick={onCreate}>New</SectionAction>}>
        My leagues
      </SectionTitle>
      {loading && leagues.length === 0 ? (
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
            className="px-5 h-11 rounded-full bg-accent text-white text-[15px] font-semibold border-0 cursor-pointer active:opacity-80"
          >
            Explore leagues
          </button>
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
            className="w-full h-12 text-[15px] font-semibold text-free bg-transparent border-0 cursor-pointer active:bg-alt/60"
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

// ── Landing page ──────────────────────────────────────────────────────────────

export default function Landing() {
  const navigate = useNavigate()
  const { session, profile, loading: authLoading, isSuperAdmin, canCreateLeague } = useAuth()
  const { showError } = useToast()
  const isLoggedIn = !!session

  const [publicLeagues,    setPublicLeagues]    = useState([])
  const [freePlays,        setFreePlays]        = useState([])
  const [myLeagues,        setMyLeagues]        = useState([])
  const [myLeaguesLoaded,  setMyLeaguesLoaded]  = useState(false)
  const [showCreateLeague, setShowCreateLeague] = useState(false)
  const [showNotifs,       setShowNotifs]       = useState(false)
  const [notifications,    setNotifications]    = useState([])
  const [toastNotif,       setToastNotif]       = useState(null)
  const [joinPending,      setJoinPending]      = useState(null)
  const [joining,          setJoining]          = useState(false)

  useEffect(() => {
    getPublicLeagues().then(setPublicLeagues).catch(console.error)
  }, [])

  useEffect(() => {
    if (!isLoggedIn) return
    getFreePlays().then(setFreePlays).catch(console.error)
    getMyNotifications().then(setNotifications).catch(console.error)
    getMyLeagues()
      .then(setMyLeagues)
      .catch(console.error)
      .finally(() => setMyLeaguesLoaded(true))
  }, [isLoggedIn])

  useEffect(() => {
    if (!profile?.id) return
    const unsubscribe = subscribeToNotifications(profile.id, newNotif => {
      setNotifications(prev => [newNotif, ...prev])
      if (isNotifAllowed(newNotif.type, profile?.notification_prefs)) {
        setToastNotif(newNotif)
      }
    })
    return () => unsubscribe?.()
  }, [profile?.id, profile?.notification_prefs])

  const joinedIds = useMemo(() => new Set(myLeagues.map(l => l.id)), [myLeagues])
  const live = useMemo(() => liveTournaments(publicLeagues, joinedIds), [publicLeagues, joinedIds])

  const canCreate     = isSuperAdmin || canCreateLeague
  const firstName     = profile?.full_name?.split(' ')[0] || 'there'
  const visibleNotifs = notifications.filter(n => isNotifAllowed(n.type, profile?.notification_prefs))
  const unreadCount   = visibleNotifs.filter(n => !n.read).length

  async function handleMarkAllRead() {
    await markAllRead()
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  function handleRead(id) {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }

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
    <NotificationToast notification={toastNotif} onDismiss={() => setToastNotif(null)} />
    <NotificationPanel
      isOpen={showNotifs}
      onClose={() => setShowNotifs(false)}
      notifications={visibleNotifs}
      onMarkAllRead={handleMarkAllRead}
      onRead={handleRead}
    />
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
      <div className="screen__top bg-bg px-4 pt-2 pb-3">

        {/* ── Brand bar ── */}
        <div className="flex items-center justify-between h-12">
          <BrandLockup />
          {isLoggedIn ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowNotifs(v => !v)}
                className="relative w-10 h-10 flex items-center justify-center rounded-full bg-alt text-text border-0 cursor-pointer active:opacity-70"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-error text-white text-[11px] font-bold px-1 leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button onClick={() => navigate('/profile')} className="bg-transparent border-0 p-0 cursor-pointer active:opacity-70" aria-label="Profile">
                <UserAvatar name={profile?.full_name} userId={profile?.id} size={40} />
              </button>
            </div>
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

      <main className="screen__body">
        <div className="px-4 pt-1 pb-8">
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
              <section>
                <SectionTitle>More</SectionTitle>
                <ListCard>
                  <ListRow
                    onClick={() => navigate('/explore')}
                    leading={<IconTile icon={<Search size={19} />} tone="accent" />}
                    title="Explore leagues"
                    subtitle={publicLeagues.length ? `${publicLeagues.length} public leagues` : 'Public leagues and tournaments'}
                  />
                  <OfflineRow navigate={navigate} />
                </ListCard>
              </section>
            </>
          ) : (
            <>
              <PublicLeagueList
                leagues={publicLeagues}
                onOpen={l => navigate(`/league/${l.id}`)}
              />
              <ListCard className="mt-6">
                <OfflineRow navigate={navigate} />
              </ListCard>
            </>
          )}
        </div>
      </main>
    </div>
    </>
  )
}
