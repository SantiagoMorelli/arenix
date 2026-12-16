/** Small helpers shared by the two profile screens. */
import { computeEloTimelines, computeRankMovement } from '../../lib/leagueInsights'

export const PCT = (n) => `${Math.round((n || 0) * 100)}%`

export function formatShortDate(ms) {
  if (!ms) return ''
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** "1st", "2nd", "3rd", "4th"… */
export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

/**
 * The 3 headline numbers under the rank card: record, win rate, and titles
 * (or the best finish while there are none). Empty until the first match.
 */
export function headlineStats(bundle) {
  if (!bundle || !(bundle.totalMatches > 0)) return []
  const wins = bundle.winsValue ?? bundle.wins?.value ?? 0
  const losses = bundle.lossesValue ?? bundle.losses?.value ?? 0
  const titles = bundle.tournamentWins || 0
  return [
    { value: `${wins}–${losses}`, label: 'Record' },
    { value: PCT(bundle.winRate?.value), label: 'Win rate' },
    titles > 0
      ? { value: String(titles), label: titles === 1 ? 'Title' : 'Titles' }
      : { value: bundle.bestRank ? ordinal(bundle.bestRank) : '-', label: 'Best finish' },
  ]
}

/**
 * Line under the name: the full name when the title shows a nickname or a
 * first name (so it adds something), otherwise nothing.
 */
export function profileSubLine(profile, title) {
  const full = profile?.full_name?.trim()
  if (!full) return null
  return full.toLowerCase() === (title || '').trim().toLowerCase() ? null : full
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
