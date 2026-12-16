/** Small helpers shared by the two profile screens. */
import { computeEloTimelines, computeRankMovement } from '../../lib/leagueInsights'

export const PCT = (n) => `${Math.round((n || 0) * 100)}%`

export function formatShortDate(ms) {
  if (!ms) return ''
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** The 3 headline numbers every profile shows under the rank card. */
export function headlineStats(bundle) {
  if (!bundle) return []
  return [
    { value: String(bundle.totalMatches || 0), label: 'Matches', colorClass: 'text-text' },
    { value: PCT(bundle.winRate?.value), label: 'Win rate', colorClass: 'text-text' },
    { value: bundle.bestRank ? `#${bundle.bestRank}` : '-', label: 'Best finish', colorClass: 'text-text' },
  ]
}

export function profileDisplayName(profile, fallback) {
  return profile?.nickname?.trim() || profile?.full_name?.split(' ')[0] || fallback || 'Player'
}

/** League players in ranking order (ELO, high to low), like the league screen. */
export function rankByElo(players) {
  return [...(players || [])].sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000))
}

/**
 * Where a player stands in one league: rank (ELO order, same as the league
 * ranking), ELO, the move since the last closed tournament and the ELO curve
 * for the sparkline. Pass `timelines` when the caller already computed it.
 */
export function leagueStanding(league, playerId, timelines = null) {
  if (!league || !playerId) return null
  const ranked = rankByElo(league.players)
  const idx = ranked.findIndex(p => p.id === playerId)
  if (idx < 0) return null
  const player = ranked[idx]
  let tl = timelines
  if (!tl) {
    try { tl = computeEloTimelines(league) } catch { tl = null }
  }
  const curve = tl ? (tl.byPlayer.get(playerId) || []).map(pt => pt.elo) : []
  const move = tl ? computeRankMovement(tl, playerId) : null
  const last = tl?.snapshots?.[tl.snapshots.length - 1] || null
  const eloDelta = curve.length >= 2 ? Math.round(curve[curve.length - 1] - curve[curve.length - 2]) : null
  return {
    leagueId: league.id,
    leagueName: league.name,
    rank: idx + 1,
    of: ranked.length,
    elo: Math.round(player.elo ?? 1000),
    move,
    eloDelta,
    since: last?.name || null,
    curve,
  }
}

/** "▲2 places since Summer Cup (+14)", or null before the first move. */
export function moveLine(standing) {
  if (!standing?.move || !standing.since) return null
  const d = standing.move.delta
  const places = d === 0
    ? 'Same place'
    : `${d > 0 ? '▲' : '▼'}${Math.abs(d)} ${Math.abs(d) === 1 ? 'place' : 'places'}`
  const elo = standing.eloDelta ? ` (${standing.eloDelta > 0 ? '+' : ''}${standing.eloDelta})` : ''
  return `${places} since ${standing.since}${elo}`
}

/** "8 of 10 matches" when a panel only covers part of the matches. */
export function sampleNote(stats) {
  return stats && stats.sampleSize < stats.totalMatches
    ? `${stats.sampleSize} of ${stats.totalMatches} matches`
    : null
}
