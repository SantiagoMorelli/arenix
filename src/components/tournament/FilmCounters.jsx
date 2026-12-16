import { Check, Lightbulb } from 'lucide-react'
import { FILM_GUIDES } from '../../lib/filmingGoals'

/**
 * "What to film" counters of one clips sheet. Each tile shows have / goal;
 * tapping it opens its guide card (onOpen(counter)).
 *   counters: from filmCounters(), or null while loading
 */
export default function FilmCounters({ counters, onOpen }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2">
        <Lightbulb size={15} className="text-accent" />
        <span className="text-[13px] font-bold text-text">What to film</span>
        <span className="text-[13px] text-dim">· tap one to see how</span>
      </div>
      {counters === null ? (
        <div className="text-[14px] text-dim py-2 text-center">Loading…</div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {counters.map(c => {
            const done = c.goal > 0 && c.have >= c.goal
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpen(c)}
                className={`min-h-[64px] rounded-[14px] px-3 py-2 text-left border-0 cursor-pointer transition-colors flex flex-col justify-between ${
                  done ? 'bg-success/15' : 'bg-alt hover:bg-line/40'
                }`}
              >
                <span className="text-[13px] font-semibold text-text leading-tight">{FILM_GUIDES[c.guide].label}</span>
                <span className={`flex items-center gap-1 text-[18px] font-bold leading-none mt-1 ${done ? 'text-success' : 'text-text'}`}>
                  {Math.min(c.have, c.goal)}<span className="text-dim text-[14px] font-semibold">/ {c.goal}</span>
                  {done && <Check size={16} className="ml-auto" strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
