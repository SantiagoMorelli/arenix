import SectionTitle from '../tournament/SectionTitle'
import { InfoPanel } from '../stats/StatInfo'
import { PROFILE_EXPLANATIONS } from './profileExplanations'

function signed(n) {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'
}

function toneOf(n) {
  return n > 0 ? 'text-success' : n < 0 ? 'text-error' : 'text-dim'
}

function detailLine(row) {
  const parts = []
  if (row.played) parts.push(`Matches ${signed(row.matches)}`)
  if (row.adjustmentKind === 'absent') parts.push(`Absent ${signed(row.adjustment)}`)
  if (row.adjustmentKind === 'attendance') parts.push(`Attendance ${signed(row.adjustment)}`)
  return parts.join(' · ')
}

/**
 * How the player's ELO moved in each closed tournament, newest first: the
 * match result plus the attendance adjustment (−10 for missing a tournament,
 * a share of the pool for playing it).
 */
export default function EloHistorySection({ rows, helpMode }) {
  if (!rows?.length) return null
  const list = [...rows].reverse()

  return (
    <section className="mb-6">
      <SectionTitle>ELO history</SectionTitle>
      <InfoPanel open={helpMode}>{PROFILE_EXPLANATIONS.eloHistory}</InfoPanel>
      <div className="bg-surface rounded-[18px] overflow-hidden divide-y divide-line">
        {list.map(row => {
          const total = row.matches + row.adjustment
          return (
            <div key={row.tournamentId} className="flex items-center gap-3 px-4 py-3 min-h-[64px]">
              <span className="flex-1 min-w-0">
                <span className="block text-[16px] font-semibold text-text leading-snug truncate">{row.name}</span>
                <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">{detailLine(row)}</span>
              </span>
              <span className={`font-display text-[24px] leading-none shrink-0 ${toneOf(total)}`}>{signed(total)}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
