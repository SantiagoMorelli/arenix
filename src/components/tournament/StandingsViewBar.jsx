import { useState } from 'react'
import { AppSheet } from '../ui-new'
import { MarcadorPills } from '../Marcador'

const VIEWS = [
  { id: 'short', label: 'Short' },
  { id: 'full', label: 'Full' },
]

const LEGEND = [
  ['P', 'Matches played'],
  ['W', 'Wins'],
  ['L', 'Losses'],
  ['PF', 'Points scored'],
  ['PA', 'Points conceded'],
  ['+/-', 'Point difference (PF minus PA)'],
  ['Pts', 'Table points'],
]

/**
 * Short / Full pills for the standings tables, plus "What's this?" that
 * explains every column. Short shows W and L; Full shows every column.
 */
export default function StandingsViewBar({ view, onChange }) {
  const [helpOpen, setHelpOpen] = useState(false)

  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <MarcadorPills items={VIEWS} active={view} onChange={onChange} />
      <button
        type="button"
        onClick={() => setHelpOpen(true)}
        className="h-9 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer shrink-0"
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
          Short shows wins and losses; Full shows every column. The places that go through have their number in orange.
        </div>
      </AppSheet>
    </div>
  )
}
