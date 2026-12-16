import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Settings as SettingsIcon, Plus } from 'lucide-react'
import { AppToast } from '../components/ui-new'
import { InfoPanel } from '../components/stats/StatInfo'
import { PROFILE_EXPLANATIONS } from '../components/profile/profileExplanations'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK_MID } from '../lib/desktop'
import { usePlayerStats } from '../hooks/usePlayerStats'
import { useAchievementUnlocks } from '../hooks/useAchievementUnlocks'
import { evaluateAchievements } from '../lib/achievements'
import { playUnlockChime } from '../lib/chime'
import { buildCoachExport } from '../lib/playerStatsExport'
import { computePlayerLeagueRecord } from '../lib/playerStats'
import { resolveScoringLevel } from '../lib/scoring'

import {
  ProfileNav, ProfileTop, PerformanceCard, RecentMatches, MatchList, EmptyCard,
} from '../components/profile/ProfileParts'
import { headlineStats, profileDisplayName } from '../components/profile/profileUtils'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import SectionTitle from '../components/tournament/SectionTitle'
import { LeagueBadge } from '../components/home/HomeParts'
import AchievementsSection from '../components/profile/AchievementsSection'
import PlayerStatsSection from '../components/profile/PlayerStatsSection'
import TournamentDrillSheet from '../components/profile/sheets/TournamentDrillSheet'
import MatchDrillSheet from '../components/profile/sheets/MatchDrillSheet'
import PointDrillSheet from '../components/profile/sheets/PointDrillSheet'
import MatchStatsOverlay from '../components/tournament/MatchStatsOverlay'
import ScreenSkeleton from '../components/ScreenSkeleton'

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'stats',    label: 'Stats'    },
  { id: 'matches',  label: 'Matches'  },
  { id: 'leagues',  label: 'Leagues'  },
]

// ─── Leagues tab ──────────────────────────────────────────────────────────────
function LeaguesTab({ leagues, navigate, profile, helpMode, grid = false }) {
  return (
    <section>
      <SectionTitle aside={leagues.length ? `${leagues.length} ${leagues.length === 1 ? 'league' : 'leagues'}` : null}>
        My leagues
      </SectionTitle>
      <InfoPanel open={helpMode}>
        {PROFILE_EXPLANATIONS.leagues}
      </InfoPanel>

      {leagues.length === 0 ? (
        <EmptyCard>You are not in any leagues yet.</EmptyCard>
      ) : (
        <div className={grid ? 'grid grid-cols-2 gap-2' : 'bg-surface rounded-[18px] overflow-hidden divide-y divide-line'}>
          {leagues.map((lg) => {
            const myPlayer = lg.players?.find(p => p.userId === profile?.id)
            const { wins, losses } = myPlayer
              ? computePlayerLeagueRecord(myPlayer.id, lg)
              : { wins: 0, losses: 0 }
            const sorted = [...(lg.players || [])].map(p => {
              const { score } = computePlayerLeagueRecord(p.id, lg)
              return { ...p, _score: score }
            }).sort((a, b) => b._score - a._score)
            const myRank = myPlayer ? sorted.findIndex(p => p.id === myPlayer.id) + 1 : 0
            const isAdmin = lg.members?.find(m => m.userId === profile?.id)?.roles?.includes('admin')
            const tournaments = lg.tournaments?.length || 0
            const sub = [
              myRank > 0 ? `#${myRank} of ${lg.players?.length || 0}` : `${lg.players?.length || 0} players`,
              `${wins}W ${losses}L`,
              `${tournaments} ${tournaments === 1 ? 'tournament' : 'tournaments'}`,
            ].join(' · ')

            return (
              <button
                key={lg.id}
                type="button"
                onClick={() => navigate(`/league/${lg.id}`)}
                className={`w-full flex items-center gap-3 px-4 py-3 min-h-[64px] text-left border-0 cursor-pointer active:bg-alt/60 transition-colors ${grid ? 'bg-surface rounded-[18px] hover:bg-alt/60' : 'bg-transparent'}`}
              >
                <LeagueBadge league={lg} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-semibold text-text leading-snug truncate">{lg.name}</span>
                  <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">{sub}</span>
                </span>
                {isAdmin && (
                  <span className="text-[13px] font-semibold text-accent bg-accent/15 px-2.5 py-1 rounded-full shrink-0">
                    Admin
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate('/explore')}
        className="w-full mt-2 flex items-center justify-center gap-2 bg-surface rounded-[18px] min-h-[52px] text-[15px] font-semibold text-accent border-0 cursor-pointer active:opacity-80 transition-opacity lg:w-auto lg:px-6 lg:hover:bg-alt/60"
      >
        <Plus size={18} />
        Join a league
      </button>
    </section>
  )
}

// ─── Profile page ─────────────────────────────────────────────────────────────
export default function Profile() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const isDesktop = useIsDesktop()
  const [toast, setToast] = useState(null)
  const [recentlyUnlockedId, setRecentlyUnlockedId] = useState(null)

  // One (?) for the whole screen
  const [helpMode, setHelpMode] = useState(false)

  // Drill-down sheet stack
  const [drillTournament, setDrillTournament] = useState(null)
  const [drillAnnotatedMatch, setDrillAnnotatedMatch] = useState(null)
  const [tournamentSheetOpen, setTournamentSheetOpen] = useState(false)

  // Match stats overlay (full GameStats) from the Matches tab
  const [statsOverlayMatch, setStatsOverlayMatch] = useState(null)

  const { loading, bundle, rawLeagues } = usePlayerStats(profile)

  const evaluated = useMemo(
    () => bundle ? evaluateAchievements(bundle) : [],
    [bundle]
  )

  // Achievement unlock side effects (toast + chime + pop animation).
  useAchievementUnlocks(evaluated, (achievement) => {
    setRecentlyUnlockedId(achievement.id)
    playUnlockChime()
    setToast({
      id: `unlock-${achievement.id}-${Date.now()}`,
      variant: 'success',
      title: 'Achievement unlocked',
      body: achievement.name,
    })
    // Clear the pop-animation flag so it doesn't replay forever.
    setTimeout(() => setRecentlyUnlockedId((cur) => (cur === achievement.id ? null : cur)), 800)
  })

  // ── Hero subline ──
  const nickname = profile?.nickname?.trim() || ''
  const handle = nickname ? `@${nickname.toLowerCase().replace(/\s+/g, '.')}` : null
  const firstLeague = rawLeagues[0]?.name || null
  const subLine = [handle, firstLeague].filter(Boolean).join(' · ') || null

  // ── Headline numbers ──
  const heroStats = useMemo(() => headlineStats(bundle), [bundle])

  async function handleExport() {
    if (!bundle || !profile) return
    const text = buildCoachExport(profile, bundle, bundle.recentMatches || [])
    try {
      await navigator.clipboard.writeText(text)
      setToast({
        id: `copy-${Date.now()}`,
        variant: 'success',
        title: 'Copied to clipboard',
        body: 'Paste into ChatGPT or Claude with a coaching prompt.',
      })
    } catch {
      setToast({
        id: `copy-err-${Date.now()}`,
        variant: 'error',
        title: 'Could not copy',
        body: 'Try selecting the text manually.',
      })
    }
  }

  // ── Drill-down handlers ──
  function openTournamentDrill() {
    setDrillTournament(null)
    setDrillAnnotatedMatch(null)
    setTournamentSheetOpen(true)
  }
  function selectTournament(t) { setDrillTournament(t) }
  function selectMatch(annotatedMatch) { setDrillAnnotatedMatch(annotatedMatch) }
  function closePoint() { setDrillAnnotatedMatch(null) }
  function closeMatch() { setDrillTournament(null) }
  function closeTournaments() {
    setTournamentSheetOpen(false)
    setDrillTournament(null)
    setDrillAnnotatedMatch(null)
  }

  // Resolve raw tournament for the drill sheets (player names, opponent names).
  const drillRawTournament = useMemo(() => {
    if (!drillTournament) return null
    const lg = rawLeagues.find(l => l.id === drillTournament.leagueId)
    if (!lg) return null
    const tour = lg.tournaments?.find(t => t.id === drillTournament.tournamentId)
    if (!tour) return null
    return { ...tour, players: lg.players }
  }, [drillTournament, rawLeagues])

  // ── Match stats overlay (Matches tab → full GameStats) ──
  /**
   * Look up the raw match object from rawLeagues using the matchId + leagueId
   * + tournamentId stored in the recentMatches entry.
   */
  function handleMatchPress(m) {
    if (!m.leagueId || !m.tournamentId) return
    const lg = rawLeagues.find(l => l.id === m.leagueId)
    if (!lg) return
    const tour = lg.tournaments?.find(t => t.id === m.tournamentId)
    if (!tour) return

    // getAllMatches equivalent (inline)
    const allMatches = [
      ...((tour.groups || []).flatMap(g => g.matches || [])),
      ...((tour.knockout?.rounds || []).flatMap(r => r.matches || [])),
      ...(tour.matches || []),
    ]
    const rawMatch = allMatches.find(x => x.id === m.matchId)
    if (!rawMatch) return

    setStatsOverlayMatch({
      match: rawMatch,
      tournament: { ...tour, players: lg.players },
      leaguePlayers: lg.players || [],
      leagueId: lg.id,
      tournamentId: tour.id,
      scoringLevel: resolveScoringLevel(tour, lg),
    })
  }

  if (loading) {
    return <ScreenSkeleton variant="profile" />
  }

  const recentMatches = bundle?.recentMatches || []

  return (
    <div className="screen bg-bg text-text">

      <ProfileNav onBack={() => navigate('/')} helpMode={helpMode} onHelpChange={setHelpMode}>
        <button
          type="button"
          onClick={() => navigate('/settings')}
          aria-label="Settings"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-dim hover:bg-alt/60 hover:text-text"
        >
          <SettingsIcon size={20} />
        </button>
      </ProfileNav>

      {/* Toast (in-flow at the top) */}
      <AppToast toast={toast} onDismiss={() => setToast(null)} />

      <main className="screen__body">
        <div className={`px-4 pb-8 ${DESK_MID} lg:pb-10`}>

          <ProfileTop
            profile={profile}
            name={profileDisplayName(profile)}
            subLine={subLine}
            stats={heroStats}
          />

          <div className="sticky top-0 z-20 -mx-4 px-4 pt-1 pb-3 bg-bg lg:-mx-8 lg:px-8 lg:pb-4">
            <SegmentedTabs items={PROFILE_TABS} active={activeTab} onChange={setActiveTab} className="lg:max-w-[520px]" />
          </div>

          {activeTab === 'overview' && (
            <>
              <div className="lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
              <RecentMatches
                matches={recentMatches}
                onSeeAll={() => setActiveTab('matches')}
                onPress={handleMatchPress}
                helpMode={helpMode}
              />
              {bundle && <PerformanceCard stats={bundle} helpMode={helpMode} />}
              </div>
              <AchievementsSection
                achievements={evaluated}
                recentlyUnlockedId={recentlyUnlockedId}
                helpMode={helpMode}
              />
            </>
          )}

          {activeTab === 'stats' && bundle && (
            <PlayerStatsSection
              stats={bundle}
              onOpenDrill={openTournamentDrill}
              onExport={handleExport}
              helpMode={helpMode}
            />
          )}

          {activeTab === 'matches' && (
            <section>
              <SectionTitle aside={recentMatches.length > 30 ? 'Last 30' : null}>Matches</SectionTitle>
              <InfoPanel open={helpMode}>{PROFILE_EXPLANATIONS.matches}</InfoPanel>
              <MatchList matches={recentMatches} onPress={handleMatchPress} wide={isDesktop} />
            </section>
          )}

          {activeTab === 'leagues' && (
            <LeaguesTab
              leagues={rawLeagues}
              navigate={navigate}
              profile={profile}
              helpMode={helpMode}
              grid={isDesktop}
            />
          )}

        </div>
      </main>

      {/* Drill-down sheets */}
      <TournamentDrillSheet
        open={tournamentSheetOpen && !drillTournament}
        onClose={closeTournaments}
        tournaments={bundle?.byTournament || []}
        onSelect={selectTournament}
      />

      <MatchDrillSheet
        open={!!drillTournament && !drillAnnotatedMatch}
        onClose={closeMatch}
        tournament={drillTournament}
        rawTournament={drillRawTournament}
        onSelect={selectMatch}
      />

      <PointDrillSheet
        open={!!drillAnnotatedMatch}
        onClose={closePoint}
        annotated={drillAnnotatedMatch}
        rawTournament={drillRawTournament}
        leaguePlayers={drillRawTournament?.players}
      />

      {/* Full GameStats overlay for matches tab */}
      {statsOverlayMatch && (
        <MatchStatsOverlay
          match={statsOverlayMatch.match}
          tournament={statsOverlayMatch.tournament}
          leaguePlayers={statsOverlayMatch.leaguePlayers}
          isAdmin={false}
          leagueId={statsOverlayMatch.leagueId}
          tournamentId={statsOverlayMatch.tournamentId}
          scoringLevel={statsOverlayMatch.scoringLevel}
          navigate={navigate}
          onClose={() => setStatsOverlayMatch(null)}
          onSaved={() => setStatsOverlayMatch(null)}
        />
      )}

    </div>
  )
}
