import { FILM_GUIDES } from '../../lib/filmingGoals'

/**
 * "What to film" counters of one clips sheet. Each tile shows the label and
 * have / goal as a big number; a finished one turns green and says Done.
 * Tapping a tile opens its guide card (onOpen(counter)).
 *   counters: from filmCounters(), or null while loading
 */
export default function FilmCounters({ counters, onOpen }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <span className="font-display text-[26px] leading-none text-text">What to film</span>
        <span className="text-[12px] font-semibold text-dim">Tap one for how</span>
      </div>
      {counters === null ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Loading">
          {[0, 1, 2, 3].map(i => <div key={i} className="h-[76px] rounded-[14px] bg-alt animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {counters.map(c => {
            const done = c.goal > 0 && c.have >= c.goal
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpen(c)}
                className={`min-h-[76px] rounded-[14px] px-3 py-2.5 text-left border-0 cursor-pointer transition-colors flex flex-col justify-between gap-1.5 ${
                  done ? 'bg-success/15' : 'bg-alt hover:bg-line/40'
                }`}
              >
                <span className="text-[13px] font-semibold text-text leading-tight">{FILM_GUIDES[c.guide].label}</span>
                <span className="flex items-baseline gap-1">
                  <span className={`font-display text-[30px] leading-none ${done ? 'text-success' : 'text-text'}`}>{Math.min(c.have, c.goal)}</span>
                  <span className="font-display text-[20px] leading-none text-dim">/ {c.goal}</span>
                  {done && <span className="ml-auto text-[12px] font-semibold tracking-[0.08em] uppercase text-success">Done</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
