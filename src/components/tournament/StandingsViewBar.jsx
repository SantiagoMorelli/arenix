import { useState } from 'react'
import { AppSheet } from '../ui-new'

const LEGEND = [
  ['P', 'Matches played'],
  ['W', 'Wins'],
  ['L', 'Losses'],
  ['PF', 'Points scored'],
  ['PA', 'Points conceded'],
  ['+/-', 'Point difference (PF minus PA)'],
  ['Pts', 'Table points'],
]

const LINK = 'h-11 px-1 bg-transparent border-0 text-[14px] font-medium text-dim underline underline-offset-4 decoration-line cursor-pointer shrink-0'

/**
 * Quiet line under the standings tables: "See full table" / "Show less"
 * switches between Short (W and L) and Full (every column), and "Columns"
 * opens a sheet that explains every column. Plain small text, so it doesn't
 * compete with the tables.
 */
export default function StandingsViewBar({ view, onChange, className = '' }) {
  const [helpOpen, setHelpOpen] = useState(false)
  const full = view === 'full'

  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <button
        type="button"
        onClick={() => onChange(full ? 'short' : 'full')}
        aria-pressed={full}
        className={`${LINK} -ml-1`}
      >
        {full ? 'Show less' : 'See full table'}
      </button>
      <button
        type="button"
        onClick={() => setHelpOpen(true)}
        className={`${LINK} -mr-1`}
      >
        Columns
      </button>

      <AppSheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Standings columns">
        <div className="bg-alt rounded-[18px] px-4">
          {LEGEND.map(([abbr, text], i) => (
            <div key={abbr} className={`flex items-center gap-3 min-h-12 ${i < LEGEND.length - 1 ? 'border-b border-line' : ''}`}>
              <span className="w-12 font-display text-[24px] leading-none text-text">{abbr}</span>
              <span className="text-[15px] text-dim">{text}</span>
            </div>
          ))}
        </div>
        <div className="text-[14px] text-dim mt-3">
          An orange place number means the team goes through.
        </div>
      </AppSheet>
    </div>
  )
}
