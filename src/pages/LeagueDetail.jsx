import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useAuth } from '../contexts/AuthContext'
import { addPlayer, updatePlayer, deletePlayer } from '../services/playerService'
import { BottomNav } from '../components/ui-new'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import LeagueHeader from '../components/league/LeagueHeader'
import LiveTournamentCard from '../components/league/LiveTournamentCard'
import LeaguePlayersTab from '../components/LeaguePlayersTab'
import LeagueStats from '../components/league/LeagueStats'
import TournamentsTab from '../components/league/TournamentsTab'
import LeagueOverview from '../components/league/LeagueOverview'
import { MarcadorSubHeader } from '../components/Marcador'
import SettingsTab from '../components/league/SettingsTab'
import LeagueHeaderMenu from '../components/league/LeagueHeaderMenu'
import AccountButtons from '../components/AccountButtons'
import { createNotification } from '../services/notificationService'
import { clearLastLeague } from '../lib/lastLeague'
import { useToast } from '../contexts/ToastContext'
import { Home, Users, Settings } from 'lucide-react'
import ScreenSkeleton from '../components/ScreenSkeleton'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK, DESK_SPLIT } from '../lib/desktop'

// Bottom nav is admin-only: the league itself (with its Ranking /
// Tournaments / Stats tabs), Players and Settings. Players and guests only
// have the league, so they get no bottom nav.
const ADMIN_NAV_ITEMS = [
  { id: 'home',     icon: <Home size={20} />,     label: 'League'   },
  { id: 'players',  icon: <Users size={20} />,    label: 'Players'  },
  { id: 'settings', icon: <Settings size={20} />, label: 'Settings' },
]

// Laptops show the tournaments list in a side column, so the main column
// only switches between the overview and Stats.
const DESKTOP_LEAGUE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'stats',    label: 'Stats'    },
]

// Phone: the overview is the league's main screen; stats and the tournament
// list open from its rows.
const LEAGUE_VIEWS = {
  overview:    null,
  stats:       'Records & stats',
  tournaments: 'Tournaments',
}

function isLive(t) {
  return t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)
}

// ─── LeagueDetail page ────────────────────────────────────────────────────────
export default function LeagueDetail() {
  const navigate             = useNavigate()
  const { id }               = useParams()
  const location             = useLocation()
  // location.state.tab can be 'players' / 'settings' (admin nav) or
  // 'tournaments' (one of the league tabs, e.g. after deleting a tournament).
  const stateTab = location.state?.tab
  const [activeTab, setActiveTab] = useState(['players', 'settings'].includes(stateTab) ? stateTab : 'home')
  const [leagueTab, setLeagueTab] = useState(stateTab in LEAGUE_VIEWS ? stateTab : 'overview')
  const { showError }        = useToast()
  const isDesktop            = useIsDesktop()

  const { league, loading, error, refetch } = useLeague(id)
  const { isAdmin, isSuperAdmin, loading: roleLoading } = useLeagueRole(id)
  const { session, profile }                 = useAuth()

  const isGuest = !session

  // Redirect guests who land on a private league to login with ?next=
  useEffect(() => {
    if (!loading && !error && league && isGuest && league.visibility !== 'public') {
      navigate(`/login?next=/league/${id}`, { replace: true })
    }
  }, [loading, error, league, isGuest, id, navigate])

  // Self-healing: if the league is gone (deleted / access lost), forget it as
  // "last visited" so the startup redirect falls through to its fallbacks.
  useEffect(() => {
    if (!loading && (error || !league) && session?.user?.id) {
      clearLastLeague(session.user.id, id)
    }
  }, [loading, error, league, session, id])

  // Settings and Players tabs are admin-only — non-admins (e.g. arriving via
  // location.state or a notification deep link) fall back to home.
  const effectiveTab =
    ['settings', 'players'].includes(activeTab) && (roleLoading || !isAdmin || isGuest)
      ? 'home'
      : activeTab

  // ── Player mutations ──────────────────────────────────────────────────────
  // Each returns false when it failed (the error toast is already shown), so
  // the Players tab only says "Done" and closes its sheet when it worked.
  async function handleAddPlayer(data) {
    try {
      await addPlayer(id, data)
      refetch()
      return true
    } catch (err) {
      showError(err, 'Could not add the player. Try again.')
      return false
    }
  }

  async function handleUpdatePlayer(playerId, updates) {
    const leagueName = league?.name || 'a league'
    const leagueId   = league?.id
    // Capture current userId before the update (needed for unlink notification)
    const currentUserId = (league?.players || []).find(p => p.id === playerId)?.userId ?? null

    try {
      await updatePlayer(playerId, updates)

      if (updates.userId) {
        await createNotification(
          updates.userId,
          'profile_linked',
          'You were added to a league',
          `Your profile was linked in ${leagueName}`,
          { leagueId },
        )
      } else if ('userId' in updates && updates.userId === null && currentUserId) {
        await createNotification(
          currentUserId,
          'profile_unlinked',
          'Profile unlinked',
          `Your profile was unlinked from ${leagueName}`,
          { leagueId },
        )
      }

      refetch()
      return true
    } catch (err) {
      showError(err, 'Could not save the player. Try again.')
      return false
    }
  }

  async function handleDeletePlayer(playerId) {
    try {
      await deletePlayer(playerId)
      refetch()
      return true
    } catch (err) {
      showError(err, 'Could not remove the player. Try again.')
      return false
    }
  }

  if (loading) {
    return <ScreenSkeleton variant="league" />
  }

  if (error || !league) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <h1 className="m-0 font-display font-normal text-[40px] leading-none">League not found</h1>
        <p className="m-0 text-[15px] text-dim max-w-[300px]">It may have been deleted, or you don&apos;t have access to it.</p>
        <button
          onClick={() => navigate('/')}
          className="mt-4 h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer"
        >
          Back to home
        </button>
      </div>
    )
  }

  const showAdminNav = !roleLoading && isAdmin && !isGuest
  const openTournament = tid => navigate(`/league/${league.id}/tournament/${tid}`)
  const newTournament  = () => navigate(`/league/${league.id}/tournament/new`)
  const liveTournaments = (league.tournaments || []).filter(isLive).reverse()
  const myPlayerId = !isGuest && profile?.id ? (league.players || []).find(p => p.userId === profile.id)?.id ?? null : null

  let headerActions = null
  if (isGuest) {
    // Laptops: the side navigation already has Sign up / Log in (and returns
    // here), so guests get no header actions there.
    headerActions = isDesktop ? null : (
      <button
        onClick={() => navigate(`/login?next=/league/${id}`)}
        className="px-4 h-10 rounded-full bg-accent text-on-accent text-[14px] font-semibold border-0 cursor-pointer"
      >
        Log in
      </button>
    )
  } else {
    // Signed in: bell + profile, and for non-admin members the overflow
    // menu with league info + leave action
    headerActions = (
      <>
        {!roleLoading && !isAdmin && <LeagueHeaderMenu league={league} />}
        <AccountButtons />
      </>
    )
  }

  // ── Laptop / desktop layout (1024px+) ──────────────────────────────────
  // Same data, state and handlers as the phone layout below. The admin
  // sections move from the bottom bar to a segmented control in the header,
  // and the league view shows Ranking / Stats next to the live and past
  // tournaments instead of three tabs.
  if (isDesktop) {
    const mainTab = leagueTab === 'stats' ? 'stats' : 'overview'
    return (
      <div className="screen bg-bg text-text">
        <LeagueHeader league={league} onBack={() => navigate('/')} actions={headerActions} />

        {showAdminNav && (
          <div className={`${DESK} shrink-0 mb-4`}>
            <SegmentedTabs
              className="w-[380px]"
              items={ADMIN_NAV_ITEMS.map(({ id: itemId, label }) => ({ id: itemId, label }))}
              active={effectiveTab}
              onChange={setActiveTab}
            />
          </div>
        )}

        <main className="screen__body">
          <div className={`${DESK} pb-10`}>

            {effectiveTab === 'home' && (
              <div className={DESK_SPLIT}>
                <section className="min-w-0">
                  <SegmentedTabs
                    className="mb-5 max-w-[320px]"
                    items={DESKTOP_LEAGUE_TABS}
                    active={mainTab}
                    onChange={setLeagueTab}
                  />
                  {mainTab === 'stats' ? (
                    <LeagueStats league={league} isGuest={isGuest} />
                  ) : (
                    <LeagueOverview
                      league={league}
                      isGuest={isGuest}
                      currentUserId={profile?.id}
                      onOpenTournament={openTournament}
                      onOpenView={setLeagueTab}
                      showTournamentsRow={false}
                    />
                  )}
                </section>

                <aside className="min-w-0 mt-8 lg:mt-0">
                  {liveTournaments.length > 0 && (
                    <div className="mb-5 flex flex-col gap-2">
                      {liveTournaments.map(t => (
                        <LiveTournamentCard
                          key={t.id}
                          tournament={t}
                          players={league.players || []}
                          myPlayerId={myPlayerId}
                          onOpen={() => openTournament(t.id)}
                        />
                      ))}
                    </div>
                  )}
                  <TournamentsTab league={league} isAdmin={isAdmin} isGuest={isGuest} currentUserId={profile?.id} hideLive />
                </aside>
              </div>
            )}

            {effectiveTab === 'players' && !isGuest && isAdmin && (
              <LeaguePlayersTab
                league={league}
                isAdmin={isAdmin}
                onAdd={handleAddPlayer}
                onDelete={handleDeletePlayer}
                onUpdate={handleUpdatePlayer}
                currentUserId={profile?.id}
              />
            )}

            {effectiveTab === 'settings' && !isGuest && isAdmin && (
              <div className="max-w-[720px]">
                <SettingsTab league={league} isAdmin={isAdmin} isSuperAdmin={isSuperAdmin} refetch={refetch} currentUserId={profile?.id} />
              </div>
            )}

          </div>
        </main>
      </div>
    )
  }

  // Phone: inside Records & stats or Tournaments the header's back goes to
  // the league, like the "League" link under it, not straight home.
  const inSubView = effectiveTab === 'home' && leagueTab !== 'overview'

  return (
    <div className="screen bg-bg text-text">

      {/* ── Fixed top header ── */}
      <LeagueHeader
        league={league}
        onBack={inSubView ? () => setLeagueTab('overview') : () => navigate('/')}
        actions={headerActions}
      />

      {/* ── Scrollable content ── */}
      <main className="screen__body">
        <div className="px-4 pb-6">

          {effectiveTab === 'home' && leagueTab === 'overview' && (
            <>
              {liveTournaments.length > 0 && (
                <div className="mb-5 flex flex-col gap-2">
                  {liveTournaments.map(t => (
                    <LiveTournamentCard key={t.id} tournament={t} players={league.players || []} myPlayerId={myPlayerId} onOpen={() => openTournament(t.id)} />
                  ))}
                </div>
              )}
              <LeagueOverview
                league={league}
                isGuest={isGuest}
                currentUserId={profile?.id}
                onOpenTournament={openTournament}
                onOpenView={setLeagueTab}
                onNewTournament={showAdminNav ? newTournament : undefined}
              />
            </>
          )}

          {effectiveTab === 'home' && leagueTab !== 'overview' && (
            <div className="-mx-4">
              <MarcadorSubHeader
                backLabel="League"
                title={LEAGUE_VIEWS[leagueTab]}
                onBack={() => setLeagueTab('overview')}
              />
            </div>
          )}

          {effectiveTab === 'home' && leagueTab === 'stats' && (
            <LeagueStats league={league} isGuest={isGuest} />
          )}

          {/* Phone: the live cards are only on the overview, so the full list
              keeps its Live now section. */}
          {effectiveTab === 'home' && leagueTab === 'tournaments' && (
            <TournamentsTab league={league} isAdmin={isAdmin} isGuest={isGuest} currentUserId={profile?.id} />
          )}

          {effectiveTab === 'players' && !isGuest && isAdmin && (
            <LeaguePlayersTab
              league={league}
              isAdmin={isAdmin}
              onAdd={handleAddPlayer}
              onDelete={handleDeletePlayer}
              onUpdate={handleUpdatePlayer}
              currentUserId={profile?.id}
            />
          )}

          {effectiveTab === 'settings' && !isGuest && isAdmin && (
            <SettingsTab league={league} isAdmin={isAdmin} isSuperAdmin={isSuperAdmin} refetch={refetch} currentUserId={profile?.id} />
          )}

        </div>
      </main>

      {/* ── Bottom navigation ── */}
      {showAdminNav && (
        <BottomNav
          items={ADMIN_NAV_ITEMS}
          active={effectiveTab}
          onChange={setActiveTab}
        />
      )}

    </div>
  )
}
