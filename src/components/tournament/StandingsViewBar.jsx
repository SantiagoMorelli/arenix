import { ChevronDown } from 'lucide-react'
import StandingsLegend from '../stats/StandingsLegend'
import { rankingOrder } from '../../lib/rankingOrder'

/**
 * The standings tables' one control, at the right end of a quiet line above
 * them (where "Columns" used to be): "All stats ⌄" opens every column, and
 * the legend under the tables explains them; "Fewer stats ⌃" goes back to
 * the short table (W and L). It replaces the Short / Full pills and the
 * Columns sheet.
 */
export default function StandingsViewBar({ view, onChange, className = '' }) {
  const full = view === 'full'
  return (
    <div className={`flex justify-end -mt-1 mb-1 ${className}`}>
      <button
        type="button"
        onClick={() => onChange(full ? 'short' : 'full')}
        aria-expanded={full}
        className="h-10 -mr-1 px-1 flex items-center gap-1 bg-transparent border-0 text-[14px] font-semibold text-accent cursor-pointer active:opacity-70"
      >
        {full ? 'Fewer stats' : 'All stats'}
        <ChevronDown size={18} strokeWidth={2.5} className={`transition-transform ${full ? 'rotate-180' : ''}`} />
      </button>
    </div>
  )
}

/**
 * What the columns mean, under the tables while every column shows.
 * `cutNote` adds what an orange place number means, where there is a cut.
 * `kind` / `hasKnockout` pick what decides the order (lib/rankingOrder).
 * `mine` adds that the shaded row is the viewer's team.
 */
export function StandingsKey({ view, cutNote = false, mine = false, kind = 'table', hasKnockout = false, className = '' }) {
  if (view !== 'full') return null
  return (
    <div className={className}>
      <StandingsLegend bare order={rankingOrder(kind, { hasKnockout })} />
      {(cutNote || mine) && (
        <div className="mt-1 text-[13px] text-dim">
          {[cutNote && 'An orange place number means the team goes through.', mine && 'The shaded row is your team.'].filter(Boolean).join(' ')}
        </div>
      )}
    </div>
  )
}
