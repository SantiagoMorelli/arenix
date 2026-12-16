import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppSheet } from '../ui-new'
import { computePlayerCard } from '../../lib/playerCard'
import { computeLeagueLeaderStats } from '../../lib/leagueInsights'
import { useLeagueWithLogs } from '../../hooks/useLeagueLogs'
import StatsLoading from '../StatsLoading'
import { leagueStanding, moveLine } from '../profile/profileUtils'
import PlayerCard from './PlayerCard'

/**
 * Bottom sheet opened from the league ranking: a short Marcador summary of
 * one player — rank, ELO and record, the move since the last tournament,
 * form and honours — and the way to the full profile.
 * Everything comes from the precomputed insights object except the stat
 * bars and play style, which read the point logs: fetched when the sheet
 * opens (already there when `league` came with them).
 */
export default function PlayerStatsSheet({ open, onClose, player, league, insights, isGuest = false }) {
  const navigate = useNavigate()

  // Same ranking rule as the league ranking (elo desc) — for the card's rank
  const rankedPlayers = useMemo(
    () => [...(league?.players || [])].sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000)),
    [league]
  )

  const { league: withLogs } = useLeagueWithLogs(league, { enabled: !!open && !!player })
  const leaderStats = useMemo(() => (withLogs ? computeLeagueLeaderStats(withLogs) : null), [withLogs])

  if (!player) return null

  const streak   = insights.streaks.get(player.id) || { wins: 0, losses: 0, winPct: 0, current: 0, best: 0, last5: [] }
  const card     = leaderStats ? computePlayerCard(player, { ...insights, leaderStats }, rankedPlayers) : null
  const label    = player.displayName || player.name
  const standing = leagueStanding(league, player.id, insights.timelines)
  const curve    = (insights.timelines.byPlayer.get(player.id) || []).map(pt => pt.elo)

  return (
    <AppSheet open={open} onClose={onClose} title={label}>
      {card ? (
        <PlayerCard
          player={player}
          card={card}
          trend={moveLine(standing)}
          curve={curve}
          streak={streak}
        />
      ) : <StatsLoading />}

      {/* ── Full profile link ── */}
      {!isGuest && (
        <button
          type="button"
          onClick={() => navigate(`/league/${league.id}/player/${player.id}`)}
          className="w-full mt-4 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold cursor-pointer border-0 active:opacity-80"
        >
          View full profile
        </button>
      )}
    </AppSheet>
  )
}
