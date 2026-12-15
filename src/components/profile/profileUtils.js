/** Small helpers shared by the two profile screens. */

export const PCT = (n) => `${Math.round((n || 0) * 100)}%`

export function formatShortDate(ms) {
  if (!ms) return ''
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** The 3 headline numbers every profile shows. */
export function headlineStats(bundle) {
  if (!bundle) return []
  return [
    { value: String(bundle.totalMatches || 0), label: 'Matches', colorClass: 'text-text' },
    { value: PCT(bundle.winRate?.value), label: 'Win rate', colorClass: 'text-success' },
    { value: bundle.bestRank ? `#${bundle.bestRank}` : '-', label: 'Best rank', colorClass: 'text-accent' },
  ]
}

export function profileDisplayName(profile, fallback) {
  return profile?.nickname?.trim() || profile?.full_name?.split(' ')[0] || fallback || 'Player'
}
