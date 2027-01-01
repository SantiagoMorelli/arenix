import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague } from '../hooks/useLeague'
import { usePageMeta } from '../hooks/usePageMeta'
import { leagueMeta } from '../lib/seo'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useAuth } from '../contexts/AuthContext'
import { addPlayer, updatePlayer, deletePlayer } from '../services/playerService'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { LeagueScreen } from '../components/league/LeagueHeader'
import LeaguePlayersTab from '../components/LeaguePlayersTab'
import LeagueStats from '../components/league/LeagueStats'
import TournamentsTab from '../components/league/TournamentsTab'
import LeagueOverview from '../components/league/LeagueOverview'
import LatestTournamentCard from '../components/league/LatestTournamentCard'
import { MarcadorSubHeader } from '../components/Marcador'
import SettingsTab from '../components/league/SettingsTab'
import FindMePrompt from '../components/league/FindMePrompt'
import LeagueHeaderMenu from '../components/league/LeagueHeaderMenu'
import { clearLastLeague } from '../lib/lastLeague'
import { useToast } from '../contexts/ToastContext'
import ScreenSkeleton from '../components/ScreenSkeleton'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK, DESK_SPLIT } from '../lib/desktop'
import { invitePath, savePendingInvite } from '../lib/pendingInvite'

// Admins reach Settings from the header's ⋯ menu; Players lives inside
// Settings. The league has no bottom navigation.

// Laptops show the tournaments list in a side column, so the main column
// only switches between the overview and Stats.
const DESKTOP_LEAGUE_TABS = [
  { id: 'overview', label: 'Home'  },
  { id: 'stats',    label: 'Stats' },
]

// Phone: the same tab bar as a tournament, Home / Stats / Tournaments.
const LEAGUE_TABS = [
  { id: 'overview',    label: 'Home'        },
  { id: 'stats',       label: 'Stats'       },
  { id: 'tournaments', label: 'Tournaments' },
]
const LEAGUE_TAB_IDS = LEAGUE_TABS.map(t => t.id)

function isLive(t) {
  return t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)
}

// ─── LeagueDetail page ────────────────────────────────────────────────────────
// leagueId: set when the short link /l/<name> shows the league in place, so
// the address stays the short one; otherwise the id comes from /league/:id.
export default function LeagueDetail({ leagueId } = {}) {
  const navigate             = useNavigate()
  const params               = useParams()
  const id                   = leagueId ?? params.id
  const location             = useLocation()
  // location.state.tab can be 'players' / 'settings' (admin nav) or
  // 'tournaments' (one of the league tabs, e.g. after deleting a tournament).
  const stateTab = location.state?.tab
  const [activeTab, setActiveTab] = useState(['players', 'settings'].includes(stateTab) ? stateTab : 'home')
  const [leagueTab, setLeagueTab] = useState(LEAGUE_TAB_IDS.includes(stateTab) ? stateTab : 'overview')
  const { showError }        = useToast()
  const isDesktop            = useIsDesktop()

  const { league, loading, error, refetch } = useLeague(id)
  usePageMeta(leagueMeta(league))
  const { isAdmin, isSuperAdmin, loading: roleLoading } = useLeagueRole(id)
  const { session, profile }                 = useAuth()

  const isGuest = !session

  // Redirect guests who land on a private league to login. With its invite
  // code they come back to the invite screen (from any browser), else here.
  useEffect(() => {
    if (!loading && !error && league && isGuest && league.visibility !== 'public') {
      const join = invitePath(league.inviteCode)
      if (join) savePendingInvite(league.inviteCode)
      navigate(`/login?next=${encodeURIComponent(join || `/league/${id}`)}`, { replace: true })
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
    try {
      await updatePlayer(playerId, updates)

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
    // Signed in: one ⋯ menu with League settings (admins),
    // the view link, My profile and Leave league (members)
    headerActions = (
      <LeagueHeaderMenu
        league={league}
        isAdmin={showAdminNav}
        roleLoading={roleLoading}
        onOpenSettings={() => setActiveTab('settings')}
      />
    )
  }

  // Settings (from the ⋯ menu) and Players inside it, same on phone and
  // laptop. Settings draws its own "League" back link on its main view.
  const backToLeague = () => setActiveTab('home')
  const adminBody = effectiveTab === 'players' ? (
    <>
      <div className="-mx-4">
        <MarcadorSubHeader backLabel="Settings" title="Players" onBack={() => setActiveTab('settings')} />
      </div>
      <LeaguePlayersTab
        league={league}
        isAdmin={isAdmin}
        onAdd={handleAddPlayer}
        onDelete={handleDeletePlayer}
        onUpdate={handleUpdatePlayer}
        currentUserId={profile?.id}
        showTitle={false}
      />
    </>
  ) : effectiveTab === 'settings' ? (
    <SettingsTab
      league={league}
      isAdmin={isAdmin}
      isSuperAdmin={isSuperAdmin}
      refetch={refetch}
      currentUserId={profile?.id}
      onBack={backToLeague}
      onOpenPlayers={() => setActiveTab('players')}
    />
  ) : null

  // ── Laptop / desktop layout (1024px+) ──────────────────────────────────
  // Same data, state and handlers as the phone layout below. The league
  // view shows Ranking / Stats next to the live and past
  // tournaments instead of three tabs.
  if (isDesktop) {
    const mainTab = leagueTab === 'stats' ? 'stats' : 'overview'
    return (
      <LeagueScreen
        league={league}
        onBack={effectiveTab === 'players' ? () => setActiveTab('settings') : effectiveTab === 'settings' ? backToLeague : () => navigate('/')}
        actions={headerActions}
        banner={effectiveTab === 'home'}
        isDesktop
      >
          <div className={`${DESK} pb-10`}>

            {effectiveTab === 'home' && (
              <div className={DESK_SPLIT}>
                <section className="min-w-0">
                  <FindMePrompt
                    league={league}
                    userId={profile?.id}
                    signedIn={!isGuest}
                    isAdmin={showAdminNav}
                    onOpenSettings={() => setActiveTab('settings')}
                  />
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
                      showTournamentsRow={false}
                      liveTournaments={liveTournaments}
                    />
                  )}
                </section>

                <aside className="min-w-0 mt-8 lg:mt-0">
                  <TournamentsTab league={league} isAdmin={isAdmin} isGuest={isGuest} currentUserId={profile?.id} hideLive />
                </aside>
              </div>
            )}

            {adminBody && <div className="max-w-[720px]">{adminBody}</div>}

          </div>
      </LeagueScreen>
    )
  }

  const onHeaderBack =
    effectiveTab === 'players' ? () => setActiveTab('settings')
    : effectiveTab === 'settings' ? backToLeague
    : () => navigate('/')

  return (
    // Fixed top header (or the banner, which scrolls away), then the scrolling content
    <LeagueScreen
      league={league}
      onBack={onHeaderBack}
      actions={headerActions}
      banner={effectiveTab === 'home'}
    >
        {/* ── Latest tournament on top, then Home / Stats / Tournaments,
              which stays pinned once the card scrolls away ── */}
        {effectiveTab === 'home' && (
          <LatestTournamentCard
            className="mx-4 mb-4"
            league={league}
            liveTournaments={liveTournaments}
            myPlayerId={myPlayerId}
            onOpen={openTournament}
          />
        )}
        {/* Notices ("Find your player", player requests) sit above the
            Home / Stats / Tournaments tabs, next to the latest tournament,
            so they show on every tab. */}
        {effectiveTab === 'home' && (
          <FindMePrompt
            className="mx-4 mb-4"
            league={league}
            userId={profile?.id}
            signedIn={!isGuest}
            isAdmin={showAdminNav}
            onOpenSettings={() => setActiveTab('settings')}
          />
        )}
        {effectiveTab === 'home' && (
          <div className="sticky z-20 bg-bg pt-1 pb-4" style={{ top: 'var(--stick-top, 0px)' }}>
            <SegmentedTabs
              className="mx-4"
              items={LEAGUE_TABS}
              active={leagueTab}
              onChange={setLeagueTab}
            />
          </div>
        )}

        <div className="px-4 pb-6">

          {effectiveTab === 'home' && leagueTab === 'overview' && (
            <LeagueOverview
              league={league}
              isGuest={isGuest}
              currentUserId={profile?.id}
              onOpenTournament={openTournament}
              onNewTournament={showAdminNav ? newTournament : undefined}
              liveTournaments={liveTournaments}
              showLatest={false}
            />
          )}

          {effectiveTab === 'home' && leagueTab === 'stats' && (
            <LeagueStats league={league} isGuest={isGuest} />
          )}

          {effectiveTab === 'home' && leagueTab === 'tournaments' && (
            <TournamentsTab league={league} isAdmin={isAdmin} isGuest={isGuest} currentUserId={profile?.id} />
          )}

          {adminBody}

        </div>
    </LeagueScreen>
  )
}
