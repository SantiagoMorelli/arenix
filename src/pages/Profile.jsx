import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { AppToast } from '../components/ui-new'
import { MarcadorMenu, MarcadorEmpty } from '../components/Marcador'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK_MID } from '../lib/desktop'
import { usePlayerStats } from '../hooks/usePlayerStats'
import { useAchievementUnlocks } from '../hooks/useAchievementUnlocks'
import { evaluateAchievements } from '../lib/achievements'
import { playUnlockChime } from '../lib/chime'
import { buildCoachExport } from '../lib/playerStatsExport'
import { computePlayerLeagueRecord } from '../lib/playerStats'
import { computeEloTimelines } from '../lib/leagueInsights'
import { resolveScoringLevel } from '../lib/scoring'

import {
  ProfileNav, NavTextButton, ProfileTop, RankCard, ProfileFigures,
  PerformanceCard, RecentMatches, MatchList, StatsGuideSheet,
} from '../components/profile/ProfileParts'
import {
  headlineStats, profileDisplayName, profileSubLine, leagueStanding, rankByElo,
} from '../components/profile/profileUtils'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import AchievementsSection from '../components/profile/AchievementsSection'
import PlayerStatsSection from '../components/profile/PlayerStatsSection'
import EloHistorySection from '../components/profile/EloHistorySection'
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
/**
 * One row per league: record and tournaments as a small label, the league
 * name, and your rank (same ELO order as the league ranking) as a big number.
 * No title of its own: the tab already says Leagues.
 */
function LeaguesTab({ leagues, navigate, profile }) {
  if (leagues.length === 0) {
    return (
      <section>
        <MarcadorEmpty
          title="No leagues yet"
          text="Join a league to play its tournaments and get a rank."
          action={(
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
            >
              Join a league
            </button>
          )}
        />
      </section>
    )
  }

  return (
    <section>
      <div className="bg-surface rounded-[18px] px-4">
        {leagues.map((lg, i) => {
          const myPlayer = lg.players?.find(p => p.userId === profile?.id)
          const { wins, losses } = myPlayer
            ? computePlayerLeagueRecord(myPlayer.id, lg)
            : { wins: 0, losses: 0 }
          const ranked = rankByElo(lg.players)
          const myRank = myPlayer ? ranked.findIndex(p => p.id === myPlayer.id) + 1 : 0
          const isAdmin = lg.members?.find(m => m.userId === profile?.id)?.roles?.includes('admin')
          const tournaments = lg.tournaments?.length || 0
          const label = [
            `${wins}W ${losses}L`,
            `${tournaments} ${tournaments === 1 ? 'tournament' : 'tournaments'}`,
          ].join(' · ')

          return (
            <button
              key={lg.id}
              type="button"
              onClick={() => navigate(`/league/${lg.id}`)}
              className={`w-full flex items-center gap-3 py-3 text-left bg-transparent border-0 cursor-pointer active:opacity-70 ${i < leagues.length - 1 ? 'border-b border-line' : ''}`}
            >
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
                  {label}
                  {isAdmin && <span className="text-text"> · Admin</span>}
                </span>
                <span className="font-display text-[26px] leading-none text-text truncate">{lg.name}</span>
              </span>
              {myRank > 0 ? (
                <span className="text-right shrink-0">
                  <span className="block font-display text-[28px] leading-none text-accent">#{myRank}</span>
                  <span className="block text-[13px] text-dim mt-1">{Math.round(myPlayer.elo ?? 1000)} ELO</span>
                </span>
              ) : (
                <span className="text-[13px] text-dim shrink-0">{lg.players?.length || 0} players</span>
              )}
              <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />
            </button>
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => navigate('/explore')}
        className="w-full mt-3 h-12 bg-surface rounded-[14px] text-[16px] font-bold text-accent border-0 cursor-pointer active:opacity-80 transition-opacity lg:w-auto lg:px-6"
      >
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
  const [guideOpen, setGuideOpen] = useState(false)

  // Drill-down sheet stack
  const [drillTournament, setDrillTournament] = useState(null)
  const [drillAnnotatedMatch, setDrillAnnotatedMatch] = useState(null)
  const [tournamentSheetOpen, setTournamentSheetOpen] = useState(false)

  // Match stats overlay (full GameStats) from the Matches tab
  const [statsOverlayMatch, setStatsOverlayMatch] = useState(null)

  const { loading, error, bundle, rawLeagues } = usePlayerStats(profile)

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

  // ── Name and the line under it (full name when the title is a nickname) ──
  const displayName = profileDisplayName(profile)
  const subLine = profileSubLine(profile, displayName)
  const inLeague = rawLeagues.some(l => l.players?.some(p => p.userId === profile?.id))

  // ── Rank card + ELO history: the league you played in last (or your first) ──
  const { standing, eloHistory } = useMemo(() => {
    const none = { standing: null, eloHistory: [] }
    if (!profile?.id) return none
    const mine = rawLeagues.filter(l => l.players?.some(p => p.userId === profile.id))
    if (!mine.length) return none
    const lastLeagueId = bundle?.recentMatches?.[0]?.leagueId
    const lg = mine.find(l => l.id === lastLeagueId) || mine[0]
    const me = lg.players.find(p => p.userId === profile.id)
    let timelines = null
    try { timelines = computeEloTimelines(lg) } catch { timelines = null }
    return {
      standing: leagueStanding(lg, me.id, timelines),
      eloHistory: timelines?.history?.get(me.id) || [],
    }
  }, [rawLeagues, bundle, profile])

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
      league: lg,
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

  const hasMatches = (bundle?.totalMatches || 0) > 0
  const canExport = hasMatches && !!profile

  return (
    <div className="screen bg-bg text-text">

      <ProfileNav onBack={() => navigate('/')}>
        <NavTextButton onClick={() => navigate('/settings')}>Settings</NavTextButton>
        <MarcadorMenu
          items={[
            { label: 'How stats work', onClick: () => setGuideOpen(true) },
            { label: 'Copy stats for an AI coach', onClick: handleExport, hidden: !canExport },
          ]}
        />
      </ProfileNav>

      {/* Toast (in-flow at the top) */}
      <AppToast toast={toast} onDismiss={() => setToast(null)} />

      <main className="screen__body">
        <div className={`px-4 pb-8 ${DESK_MID} lg:pb-10`}>

          <ProfileTop
            profile={profile}
            name={displayName}
            subLine={subLine}
          />

          {error ? (
            <MarcadorEmpty
              title="Couldn't load your stats"
              text="Check your connection and try again."
              action={(
                <button
                  type="button"
                  onClick={() => navigate(0)}
                  className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                >
                  Try again
                </button>
              )}
            />
          ) : (
          <>
          {(standing || hasMatches) && (
            <div className="flex flex-col gap-3 mb-5 lg:grid lg:grid-cols-2 lg:items-stretch">
              <RankCard
                standing={standing}
                mine
                onClick={standing ? () => navigate(`/league/${standing.leagueId}`) : undefined}
              />
              <ProfileFigures stats={heroStats} />
            </div>
          )}

          <div className="sticky top-0 z-20 -mx-4 px-4 pt-1 pb-3 bg-bg lg:-mx-8 lg:px-8 lg:pb-4">
            <SegmentedTabs items={PROFILE_TABS} active={activeTab} onChange={setActiveTab} className="lg:max-w-[520px]" />
          </div>

          {activeTab === 'overview' && (
            <>
              {hasMatches ? (
                <div className="lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
                  <RecentMatches
                    matches={recentMatches}
                    onSeeAll={() => setActiveTab('matches')}
                    onPress={handleMatchPress}
                  />
                  <PerformanceCard stats={bundle} />
                </div>
              ) : (
                <MarcadorEmpty
                  className="mb-6"
                  title="No matches yet"
                  text={inLeague
                    ? 'Your form and stats fill in after your first tournament match.'
                    : 'Join a league to play tournaments and start your stats.'}
                  action={inLeague ? null : (
                    <button
                      type="button"
                      onClick={() => navigate('/explore')}
                      className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                    >
                      Join a league
                    </button>
                  )}
                />
              )}
              <EloHistorySection rows={eloHistory} />
              <AchievementsSection
                achievements={evaluated}
                recentlyUnlockedId={recentlyUnlockedId}
              />
            </>
          )}

          {activeTab === 'stats' && (
            <PlayerStatsSection
              stats={bundle}
              onOpenDrill={openTournamentDrill}
            />
          )}

          {activeTab === 'matches' && (
            <section>
              <MatchList matches={recentMatches} onPress={handleMatchPress} wide={isDesktop} />
              {recentMatches.length > 30 && (
                <p className="m-0 mt-2 px-1 text-[13px] text-dim">Showing your last 30 matches.</p>
              )}
            </section>
          )}

          {activeTab === 'leagues' && (
            <LeaguesTab
              leagues={rawLeagues}
              navigate={navigate}
              profile={profile}
            />
          )}
          </>
          )}

        </div>
      </main>

      <StatsGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} withLeagues />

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
          league={statsOverlayMatch.league}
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
