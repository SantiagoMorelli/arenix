import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useAuth } from '../contexts/AuthContext'
import { addPlayer, updatePlayer, deletePlayer } from '../services/playerService'
import { BottomNav, BallSpinner } from '../components/ui-new'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import LeagueHeader from '../components/league/LeagueHeader'
import LiveTournamentCard from '../components/league/LiveTournamentCard'
import LeaguePlayersTab from '../components/LeaguePlayersTab'
import RankingsTab from '../components/league/RankingsTab'
import TournamentsTab from '../components/league/TournamentsTab'
import SettingsTab from '../components/league/SettingsTab'
import LeagueHeaderMenu from '../components/league/LeagueHeaderMenu'
import { createNotification } from '../services/notificationService'
import { clearLastLeague } from '../lib/lastLeague'
import { useToast } from '../contexts/ToastContext'
import { Home, Users, Settings } from 'lucide-react'

// Bottom nav is admin-only: the league itself (with its Ranking /
// Tournaments / Stats tabs), Players and Settings. Players and guests only
// have the league, so they get no bottom nav.
const ADMIN_NAV_ITEMS = [
  { id: 'home',     icon: <Home size={20} />,     label: 'League'   },
  { id: 'players',  icon: <Users size={20} />,    label: 'Players'  },
  { id: 'settings', icon: <Settings size={20} />, label: 'Settings' },
]

const LEAGUE_TABS = [
  { id: 'ranking',     label: 'Ranking'     },
  { id: 'tournaments', label: 'Tournaments' },
  { id: 'stats',       label: 'Stats'       },
]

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
  const [leagueTab, setLeagueTab] = useState(LEAGUE_TABS.some(t => t.id === stateTab) ? stateTab : 'ranking')
  const { showError }        = useToast()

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
  async function handleAddPlayer(data) {
    try {
      await addPlayer(id, data)
      refetch()
    } catch (err) {
      showError(err, 'Failed to add player.')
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
          'You were added to a league 🤝',
          `Your profile was linked in ${leagueName}`,
          { leagueId },
        )
      } else if ('userId' in updates && updates.userId === null && currentUserId) {
        await createNotification(
          currentUserId,
          'profile_unlinked',
          'Profile unlinked 🔓',
          `Your profile was unlinked from ${leagueName}`,
          { leagueId },
        )
      }

      refetch()
    } catch (err) {
      showError(err, 'Failed to update player.')
    }
  }

  async function handleDeletePlayer(playerId) {
    try {
      await deletePlayer(playerId)
      refetch()
    } catch (err) {
      showError(err, 'Failed to delete player.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-bg text-text">
        <BallSpinner size={32} />
      </div>
    )
  }

  if (error || !league) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2">
        <div className="text-[18px] font-bold">League not found</div>
        <button onClick={() => navigate('/')} className="text-[13px] text-accent font-semibold bg-transparent border-0 cursor-pointer">
          ← Back to home
        </button>
      </div>
    )
  }

  const showAdminNav = !roleLoading && isAdmin && !isGuest
  const liveTournaments = (league.tournaments || []).filter(isLive).reverse()

  let headerActions = null
  if (isGuest) {
    headerActions = (
      <button
        onClick={() => navigate(`/login?next=/league/${id}`)}
        className="px-3.5 h-9 rounded-full bg-accent text-white text-[14px] font-semibold border-0 cursor-pointer"
      >
        Log in
      </button>
    )
  } else if (!roleLoading && !isAdmin) {
    // Non-admin member: overflow menu with league info + leave action
    headerActions = <LeagueHeaderMenu league={league} />
  }

  return (
    <div className="screen bg-bg text-text">

      {/* ── Fixed top header ── */}
      <LeagueHeader league={league} onBack={() => navigate('/')} actions={headerActions} />

      {/* ── Guest join banner (public leagues only) ── */}
      {isGuest && (
        <div className="mx-4 mb-3 flex items-center gap-3 bg-accent/10 rounded-[18px] px-4 py-3">
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-semibold text-text leading-snug">Viewing as guest</div>
            <div className="text-[13px] text-dim mt-0.5">Log in or sign up to join this league.</div>
          </div>
          <button
            onClick={() => navigate(`/login?next=/league/${id}`)}
            className="shrink-0 px-3.5 h-9 rounded-full bg-accent text-white text-[14px] font-semibold border-0 cursor-pointer"
          >
            Join
          </button>
        </div>
      )}

      {/* ── League view: live tournament + Ranking / Tournaments / Stats ── */}
      {effectiveTab === 'home' && (
        <>
          {liveTournaments.length > 0 && (
            <div className="mx-4 mb-3 flex flex-col gap-2 shrink-0">
              {liveTournaments.map(t => (
                <LiveTournamentCard
                  key={t.id}
                  tournament={t}
                  onOpen={() => navigate(`/league/${league.id}/tournament/${t.id}`)}
                />
              ))}
            </div>
          )}
          <SegmentedTabs
            className="mx-4 mb-4 shrink-0"
            items={LEAGUE_TABS}
            active={leagueTab}
            onChange={setLeagueTab}
          />
        </>
      )}

      {/* ── Scrollable content ── */}
      <main className="screen__body">
        <div className="px-4 pb-6">

          {effectiveTab === 'home' && leagueTab !== 'tournaments' && (
            <RankingsTab
              key={leagueTab}
              view={leagueTab}
              league={league}
              isGuest={isGuest}
              currentUserId={profile?.id}
            />
          )}

          {effectiveTab === 'home' && leagueTab === 'tournaments' && (
            <TournamentsTab league={league} isAdmin={isAdmin} isGuest={isGuest} hideLive />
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
