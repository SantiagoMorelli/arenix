import { useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ProfileNav, ProfileTop, RankCard, ProfileFigures,
  PerformanceCard, RecentMatches, MatchList, StatsGuideSheet,
} from '../components/profile/ProfileParts'
import { headlineStats, profileDisplayName, profileSubLine, leagueStanding } from '../components/profile/profileUtils'
import { MarcadorMenu, MarcadorEmpty } from '../components/Marcador'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import AchievementsSection from '../components/profile/AchievementsSection'
import PlayerStatsSection from '../components/profile/PlayerStatsSection'
import EloHistorySection from '../components/profile/EloHistorySection'
import { computeEloTimelines } from '../lib/leagueInsights'
import { evaluateAchievements } from '../lib/achievements'
import { computeAllPlayerStats } from '../lib/playerStats'
import { resolveScoringLevel } from '../lib/scoring'
import { calcFinalStandings } from '../lib/standings'
import { useLeague } from '../hooks/useLeague'
import { useLeagueWithLogs } from '../hooks/useLeagueLogs'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { usePlayerStatsForUser } from '../hooks/usePlayerStatsForUser'
import { buildCoachExport } from '../lib/playerStatsExport'
import { useToast } from '../contexts/ToastContext'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK_MID } from '../lib/desktop'
import ScreenSkeleton from '../components/ScreenSkeleton'
import { describeTeam } from '../lib/teamDisplay'

// ── Helpers ───────────────────────────────────────────────────────────────────
function getAllMatches(tour) {
  return [
    ...((tour.groups  || []).flatMap(g => g.matches || [])),
    ...((tour.knockout?.rounds || []).flatMap(r => r.matches || [])),
    ...(tour.matches || []),
  ]
}

// ── Full profile view (used for both linked and guest players) ─────────────────
const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'stats',    label: 'Stats'    },
  { id: 'matches',  label: 'Matches'  },
]

function FullProfileView({ profile, bundle, player, navigate, isMe = false, eloHistory = [], standing = null }) {
  const [activeTab, setActiveTab] = useState('overview')
  const [guideOpen, setGuideOpen] = useState(false)
  const isDesktop = useIsDesktop()
  const { addToast } = useToast()

  const achievements = useMemo(
    () => bundle ? evaluateAchievements(bundle) : [],
    [bundle]
  )

  const heroStats = useMemo(() => headlineStats(bundle), [bundle])

  const displayName = profileDisplayName(profile, player.displayName || player.name)
  const subLine = profileSubLine(profile, displayName)
  const recentMatches = bundle?.recentMatches || []
  const hasMatches = (bundle?.totalMatches || 0) > 0
  const canExport = isMe && hasMatches && !!profile

  async function handleExport() {
    if (!bundle || !profile) return
    const text = buildCoachExport(profile, bundle, bundle.recentMatches || [])
    try {
      await navigator.clipboard.writeText(text)
      addToast({
        id: `copy-${Date.now()}`,
        variant: 'success',
        title: 'Copied to clipboard',
        body: 'Paste into ChatGPT or Claude with a coaching prompt.',
      })
    } catch (err) {
      console.error('Failed to copy', err)
      addToast({
        id: `copy-err-${Date.now()}`,
        variant: 'error',
        title: 'Could not copy',
        body: 'Try again, or copy from your own profile.',
      })
    }
  }

  return (
    <div className="screen bg-bg text-text">
      <ProfileNav onBack={() => navigate(-1)}>
        <MarcadorMenu
          items={[
            { label: 'How stats work', onClick: () => setGuideOpen(true) },
            { label: 'Copy stats for an AI coach', onClick: handleExport, hidden: !canExport },
          ]}
        />
      </ProfileNav>

      <main className="screen__body">
        <div className={`px-4 pb-8 ${DESK_MID} lg:pb-10`}>

          <ProfileTop profile={profile} name={displayName} subLine={subLine} />

          {(standing || hasMatches) && (
            <div className="flex flex-col gap-3 mb-5 lg:grid lg:grid-cols-2 lg:items-stretch">
              <RankCard standing={standing} mine={isMe} />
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
                  />
                  <PerformanceCard stats={bundle} />
                </div>
              ) : (
                <MarcadorEmpty
                  className="mb-6"
                  title="No matches yet"
                  text="Form and stats fill in after the first tournament match."
                />
              )}
              <EloHistorySection rows={eloHistory} />
              <AchievementsSection achievements={achievements} recentlyUnlockedId={null} />
            </>
          )}

          {activeTab === 'stats' && (
            <PlayerStatsSection stats={bundle} onOpenDrill={null} />
          )}

          {activeTab === 'matches' && (
            <section>
              <MatchList matches={recentMatches} wide={isDesktop} />
              {recentMatches.length > 30 && (
                <p className="m-0 mt-2 px-1 text-[13px] text-dim">Showing the last 30 matches.</p>
              )}
            </section>
          )}

        </div>
      </main>

      <StatsGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}

// ── Build stats bundle from a single league (for guest players) ───────────────
function buildLeagueBundle(league, player) {
  const annotated     = []
  const tournamentWins = new Set()
  const recentMatches = []

  for (const tour of league.tournaments || []) {
    const level = resolveScoringLevel(tour, league)
    const myTeam = tour.teams?.find(t => t.players?.includes(player.id))
    if (!myTeam) continue

    const allPlayed = getAllMatches(tour).filter(m => m.played)

    // Finish rank within this tournament
    let finishRank = null
    if (allPlayed.length > 0) {
      try {
        const standings = calcFinalStandings(tour.teams || [], allPlayed, tour.knockout?.rounds || [])
        const idx = standings.findIndex(s => s.id === myTeam.id)
        finishRank = idx >= 0 ? idx + 1 : null
      } catch { /* ignore */ }
    }
    if (finishRank === 1) tournamentWins.add(tour.id)

    const tDate = new Date(tour.date || tour.created_at || 0).getTime()

    for (const m of allPlayed) {
      if (m.team1 !== myTeam.id && m.team2 !== myTeam.id) continue

      const playerTeamId   = m.team1 === myTeam.id ? m.team1 : m.team2
      const opposingTeamId = m.team1 === myTeam.id ? m.team2 : m.team1
      const date = (() => {
        const d = new Date(m.created_at || m.played_at || 0)
        return Number.isNaN(d.getTime()) ? tDate : d.getTime()
      })()

      const oppTeam = tour.teams?.find(t => t.id === opposingTeamId)
      const oppName = oppTeam
        ? describeTeam(oppTeam, league.players || []).text
        : 'Unknown'

      annotated.push({
        match: m,
        pid: player.id,
        playerTeamNum:  m.team1 === myTeam.id ? 1 : 2,
        playerTeamId,
        opposingTeamId,
        tournamentId:   tour.id,
        tournamentName: tour.name,
        leagueId:       league.id,
        leagueName:     league.name,
        date,
        finishRank,
        level,
      })

      recentMatches.push({
        matchId:        m.id,
        date,
        won:            m.winner === playerTeamId,
        score1:         m.score1,
        score2:         m.score2,
        opponentName:   oppName,
        tournamentName: tour.name,
        leagueName:     league.name,
        leagueId:       league.id,
        tournamentId:   tour.id,
      })
    }
  }

  const stats = computeAllPlayerStats(annotated)
  stats.leagueCount     = 1
  stats.tournamentWins  = tournamentWins.size
  stats.uniquePartners  = 0
  stats.uniqueOpponents = 0

  let bestRankNum = Infinity
  for (const t of stats.byTournament) {
    if (t.finishRank && t.finishRank < bestRankNum) bestRankNum = t.finishRank
  }
  stats.bestRank = Number.isFinite(bestRankNum) ? bestRankNum : null

  // Per-match point/ace tally
  const matchScoring = new Map()
  for (const a of annotated) {
    let pts = 0; let aces = 0
    for (const e of a.match.log || []) {
      if (e.scoringPlayerId === a.pid) { pts++; if (e.pointType === 'ace') aces++ }
    }
    matchScoring.set(a.match.id, { points: pts, aces })
  }
  for (const r of recentMatches) {
    const ms = matchScoring.get(r.matchId)
    if (ms) { r.points = ms.points; r.aces = ms.aces }
  }
  recentMatches.sort((a, b) => (b.date || 0) - (a.date || 0))
  stats.recentMatches = recentMatches

  return stats
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function PlayerProfile() {
  const { id, pid }    = useParams()
  const navigate       = useNavigate()
  const { league, loading: leagueLoading, error: leagueError } = useLeague(id)
  const { isAdmin, loading: roleLoading }  = useLeagueRole(id)
  const { profile: myProfile } = useAuth()

  const player = useMemo(
    () => league?.players?.find(p => p.id === pid) || null,
    [league, pid]
  )

  // Admins see a linked player's stats across all their leagues. Everyone
  // else sees this league only (what the league screen already shows them),
  // so a member never loads another player's other leagues.
  const showAllLeagues = !roleLoading && isAdmin && !!player?.userId

  // For linked players (admin view) — returns { loading, bundle, rawLeagues, targetProfile }
  // Handles null userId gracefully (returns loading:false immediately)
  const { loading: statsLoading, bundle: linkedBundle, targetProfile } =
    usePlayerStatsForUser(showAllLeagues ? player.userId : null)

  // Guest players, and any player for non-admin viewers — this league's data,
  // with the point logs (fetched once the role is known and this view is used)
  const wantLeagueBundle = !roleLoading && !!player && !showAllLeagues
  const { league: leagueWithLogs } = useLeagueWithLogs(league, { enabled: wantLeagueBundle })
  const leagueBundle = useMemo(() => {
    if (!leagueWithLogs || !player || showAllLeagues) return null
    return buildLeagueBundle(leagueWithLogs, player)
  }, [leagueWithLogs, player, showAllLeagues])

  // Profile built from the league's player row (name, nickname, photo)
  const leagueProfile = useMemo(() => {
    if (!player || showAllLeagues) return null
    return {
      id:         player.userId || player.id,
      full_name:  player.fullName || player.name,
      nickname:   player.nickname  || null,
      avatar_url: player.avatarUrl || null,
      country:    player.country   || null,
      gender:     player.gender || player.sex || null,
    }
  }, [player, showAllLeagues])

  // ELO timelines of this league: per-tournament changes and the rank card
  const timelines = useMemo(() => {
    if (!league) return null
    try {
      return computeEloTimelines(league)
    } catch {
      return null
    }
  }, [league])

  // Per-tournament ELO changes (matches + attendance adjustment) in this league
  const eloHistory = useMemo(
    () => (timelines && pid ? timelines.history.get(pid) || [] : []),
    [timelines, pid]
  )

  // Rank (same ELO order as the league ranking), ELO, move and curve
  const standing = useMemo(
    () => (league && pid ? leagueStanding(league, pid, timelines) : null),
    [league, pid, timelines]
  )

  const loading  = leagueLoading || roleLoading || (showAllLeagues && statsLoading)
    || (wantLeagueBundle && !leagueWithLogs)

  if (loading) {
    return <ScreenSkeleton variant="profile" />
  }

  if (!player) {
    const failed = !!leagueError && !league
    return (
      <div className="screen bg-bg text-text">
        <ProfileNav onBack={() => navigate(-1)} />
        <main className="screen__body">
          <div className={`px-4 pt-6 ${DESK_MID}`}>
            <MarcadorEmpty
              title={failed ? "Couldn't load this player" : 'Player not found'}
              text={failed
                ? 'Check your connection and try again.'
                : 'They may have left the league or the link is old.'}
              action={(
                <button
                  type="button"
                  onClick={failed ? () => navigate(0) : () => navigate(-1)}
                  className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                >
                  {failed ? 'Try again' : 'Go back'}
                </button>
              )}
            />
          </div>
        </main>
      </div>
    )
  }

  return (
    <FullProfileView
      profile={showAllLeagues ? targetProfile : leagueProfile}
      bundle={showAllLeagues ? linkedBundle : leagueBundle}
      player={player}
      navigate={navigate}
      isMe={!!player.userId && player.userId === myProfile?.id}
      eloHistory={eloHistory}
      standing={standing}
    />
  )
}
