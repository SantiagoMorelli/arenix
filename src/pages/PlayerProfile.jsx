import { useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ProfileNav, ProfileTop, PerformanceCard, RecentMatches, MatchList,
} from '../components/profile/ProfileParts'
import { headlineStats, profileDisplayName } from '../components/profile/profileUtils'
import { PROFILE_EXPLANATIONS } from '../components/profile/profileExplanations'
import { InfoPanel } from '../components/stats/StatInfo'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import SectionTitle from '../components/tournament/SectionTitle'
import AchievementsSection from '../components/profile/AchievementsSection'
import PlayerStatsSection from '../components/profile/PlayerStatsSection'
import EloHistorySection from '../components/profile/EloHistorySection'
import { computeEloTimelines } from '../lib/leagueInsights'
import { evaluateAchievements } from '../lib/achievements'
import { computeAllPlayerStats } from '../lib/playerStats'
import { resolveScoringLevel } from '../lib/scoring'
import { calcOverallStandings } from '../lib/standings'
import { useLeague } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { usePlayerStatsForUser } from '../hooks/usePlayerStatsForUser'
import { buildCoachExport } from '../lib/playerStatsExport'
import { useToast } from '../contexts/ToastContext'
import { useAuth } from '../contexts/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK_MID } from '../lib/desktop'
import ScreenSkeleton from '../components/ScreenSkeleton'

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

function FullProfileView({ profile, bundle, rank, player, navigate, isMe = false, eloHistory = [] }) {
  const [activeTab, setActiveTab] = useState('overview')
  const isDesktop = useIsDesktop()
  const [helpMode, setHelpMode] = useState(false)
  const { addToast } = useToast()

  const achievements = useMemo(
    () => bundle ? evaluateAchievements(bundle) : [],
    [bundle]
  )

  const heroStats = useMemo(() => headlineStats(bundle), [bundle])

  const subLine = useMemo(() => {
    const nick   = profile?.nickname?.trim()
    const handle = nick ? `@${nick.toLowerCase().replace(/\s+/g, '.')}` : null
    const parts  = [rank ? `#${rank} in this league` : null, handle].filter(Boolean)
    return parts.join(' · ') || null
  }, [profile, rank])

  const displayName = profileDisplayName(profile, player.displayName || player.name)
  const recentMatches = bundle?.recentMatches || []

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
    }
  }

  return (
    <div className="screen bg-bg text-text">
      <ProfileNav onBack={() => navigate(-1)} helpMode={helpMode} onHelpChange={setHelpMode} />

      <main className="screen__body">
        <div className={`px-4 pb-8 ${DESK_MID} lg:pb-10`}>

          <ProfileTop profile={profile} name={displayName} subLine={subLine} stats={heroStats} />

          <div className="sticky top-0 z-20 -mx-4 px-4 pt-1 pb-3 bg-bg lg:-mx-8 lg:px-8 lg:pb-4">
            <SegmentedTabs items={PROFILE_TABS} active={activeTab} onChange={setActiveTab} className="lg:max-w-[520px]" />
          </div>

          {activeTab === 'overview' && (
            <>
              <div className="lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
              <RecentMatches
                matches={recentMatches}
                onSeeAll={() => setActiveTab('matches')}
                helpMode={helpMode}
              />
              {bundle && <PerformanceCard stats={bundle} helpMode={helpMode} />}
              </div>
              <EloHistorySection rows={eloHistory} helpMode={helpMode} />
              <AchievementsSection achievements={achievements} recentlyUnlockedId={null} helpMode={helpMode} />
            </>
          )}

          {activeTab === 'stats' && bundle && (
            <PlayerStatsSection
              stats={bundle}
              onOpenDrill={null}
              onExport={isMe ? handleExport : null}
              helpMode={helpMode}
            />
          )}

          {activeTab === 'matches' && (
            <section>
              <SectionTitle>Matches</SectionTitle>
              <InfoPanel open={helpMode}>{PROFILE_EXPLANATIONS.matches}</InfoPanel>
              <MatchList matches={recentMatches} wide={isDesktop} />
            </section>
          )}

        </div>
      </main>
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
        const standings = calcOverallStandings(tour.teams || [], allPlayed)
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
        ? (oppTeam.name || (oppTeam.players || []).map(pid => {
            const p = league.players?.find(pp => pp.id === pid)
            return p?.displayName || p?.name || '?'
          }).join(' & '))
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
  const { league, loading: leagueLoading } = useLeague(id)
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

  // Guest players, and any player for non-admin viewers — this league's data
  const leagueBundle = useMemo(() => {
    if (!league || !player || showAllLeagues) return null
    return buildLeagueBundle(league, player)
  }, [league, player, showAllLeagues])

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

  // Same order as the league ranking (ELO), so "#N in this league" matches it
  const rank = useMemo(() => {
    if (!league?.players) return 0
    const sorted = [...league.players].sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000))
    return sorted.findIndex(p => p.id === pid) + 1
  }, [league, pid])

  // Per-tournament ELO changes (matches + attendance adjustment) in this league
  const eloHistory = useMemo(() => {
    if (!league || !pid) return []
    try {
      return computeEloTimelines(league).history.get(pid) || []
    } catch {
      return []
    }
  }, [league, pid])

  const loading  = leagueLoading || roleLoading || (showAllLeagues && statsLoading)

  if (loading) {
    return <ScreenSkeleton variant="profile" />
  }

  if (!player) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-[20px] font-bold text-text">Player not found</div>
        <button
          onClick={() => navigate(-1)}
          className="text-[15px] text-accent font-semibold border-0 bg-transparent cursor-pointer"
        >
          Go back
        </button>
      </div>
    )
  }

  return (
    <FullProfileView
      profile={showAllLeagues ? targetProfile : leagueProfile}
      bundle={showAllLeagues ? linkedBundle : leagueBundle}
      rank={rank}
      player={player}
      navigate={navigate}
      isMe={!!player.userId && player.userId === myProfile?.id}
      eloHistory={eloHistory}
    />
  )
}
