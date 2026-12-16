import { useState } from 'react'
import { SectionHead, HeadAction } from './ProfileParts'

const PREVIEW = 3

function signed(n) {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'
}

function toneOf(n) {
  return n > 0 ? 'text-success' : n < 0 ? 'text-error' : 'text-dim'
}

function detailLine(row) {
  const parts = []
  if (row.played) parts.push(`Matches ${signed(Math.round(row.matches))}`)
  if (row.adjustmentKind === 'absent') parts.push(`Absent ${signed(Math.round(row.adjustment))}`)
  if (row.adjustmentKind === 'attendance') parts.push(`Attendance ${signed(Math.round(row.adjustment))}`)
  return parts.join(' · ')
}

/**
 * How the player's ELO moved in each closed tournament, newest first: one
 * row per tournament with the total change as a big number and the split
 * (matches, attendance) as a small line. The last 3 show; "See all" in the
 * heading opens the rest in place.
 */
export default function EloHistorySection({ rows }) {
  const [showAll, setShowAll] = useState(false)
  if (!rows?.length) return null
  const list = [...rows].reverse()
  const shown = showAll ? list : list.slice(0, PREVIEW)
  const net = Math.round(rows.reduce((s, r) => s + r.matches + r.adjustment, 0))

  return (
    <section className="mb-6">
      <SectionHead
        title="ELO history"
        aside={`${signed(net)} overall`}
        action={list.length > PREVIEW
          ? <HeadAction onClick={() => setShowAll(v => !v)}>{showAll ? 'Show less' : 'See all'}</HeadAction>
          : null}
      />
      <div className="bg-surface rounded-[18px] px-4">
        {shown.map((row, i) => {
          const total = Math.round(row.matches + row.adjustment)
          return (
            <div
              key={row.tournamentId}
              className={`flex items-center gap-3 py-3 ${i < shown.length - 1 ? 'border-b border-line' : ''}`}
            >
              <span className="flex-1 min-w-0">
                <span className="block text-[16px] font-semibold text-text truncate">{row.name}</span>
                {detailLine(row) && <span className="block text-[13px] text-dim truncate mt-0.5">{detailLine(row)}</span>}
              </span>
              <span className={`font-display text-[26px] leading-none shrink-0 ${toneOf(total)}`}>{signed(total)}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
