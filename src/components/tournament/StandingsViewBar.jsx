import { useState } from 'react'
import { HelpCircle } from 'lucide-react'
import { AppSheet } from '../ui-new'

const VIEWS = [
  { id: 'short', label: 'Short' },
  { id: 'full', label: 'Full' },
]

const LEGEND = [
  ['P', 'Matches played'],
  ['W', 'Wins'],
  ['L', 'Losses'],
  ['PF', 'Points scored (points for)'],
  ['PA', 'Points conceded (points against)'],
  ['+/-', 'Point difference (PF minus PA)'],
  ['Pts', 'Table points'],
]

/**
 * Short / Full switch for the standings tables, plus a (?) that explains
 * every column. Short shows P, W, +/- and Pts; Full adds L, PF and PA.
 */
export default function StandingsViewBar({ view, onChange }) {
  const [helpOpen, setHelpOpen] = useState(false)

  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <div className="flex bg-alt rounded-[10px] p-0.5">
        {VIEWS.map(v => (
          <button
            key={v.id}
            onClick={() => onChange(v.id)}
            className={`h-8 px-4 rounded-lg border-0 text-[13px] font-semibold cursor-pointer transition-colors ${
              view === v.id ? 'bg-surface text-text shadow-sm' : 'bg-transparent text-dim'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <button
        onClick={() => setHelpOpen(true)}
        aria-label="What the columns mean"
        className="w-10 h-10 -mr-2 flex items-center justify-center bg-transparent border-0 text-dim cursor-pointer"
      >
        <HelpCircle size={20} strokeWidth={2} />
      </button>

      <AppSheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Standings columns">
        <div className="flex flex-col">
          {LEGEND.map(([abbr, text]) => (
            <div key={abbr} className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0">
              <span className="w-10 text-[15px] font-bold text-text">{abbr}</span>
              <span className="text-[15px] text-dim">{text}</span>
            </div>
          ))}
          <div className="text-[13px] text-dim mt-3">
            The top 2 of each table go through to the next stage. Their rank is shown in orange.
          </div>
        </div>
      </AppSheet>
    </div>
  )
}
