import { AppSheet } from '../ui-new'

/**
 * AwardRankingSheet — the full ranking for one award, as one Marcador list:
 * place, name (with the secondary stat under it) and the value as a big
 * number. The leader's place and value are orange (red for the funny awards).
 *
 * Props:
 *   open       boolean
 *   onClose    fn
 *   title      string                 — e.g. "Tip Master"
 *   tagline    string?                — one line under the title
 *   Icon       lucide component       — accepted for compatibility, not drawn
 *   funny      boolean                — error-toned styling for negative awards
 *   valueLabel string                 — unit suffix shown after each value
 *   secondaryLabel string?            — unit for the secondary stat (e.g. 'serves')
 *   entries    Array<{ pid, name, value, secondary? }>  — pre-sorted desc
 */
export default function AwardRankingSheet({
  open, onClose, title, tagline = '', funny = false, valueLabel = '', secondaryLabel = '', entries = [],
}) {
  const lead = funny ? 'text-error' : 'text-accent'

  return (
    <AppSheet open={open} onClose={onClose} title={title}>
      {tagline && <p className="m-0 text-[14px] text-dim -mt-2 mb-3">{tagline}</p>}
      {entries.length === 0 ? (
        <div className="text-[15px] text-dim text-center py-6">No qualifying players yet.</div>
      ) : (
        <div>
          {entries.map((row, i) => (
            <div
              key={row.pid}
              className={`flex items-center gap-3 min-h-12 py-2 ${i < entries.length - 1 ? 'border-b border-line' : ''}`}
            >
              <span className={`w-8 shrink-0 font-display text-[24px] leading-none ${i === 0 ? lead : 'text-dim'}`}>
                {i + 1}
              </span>
              <span className="flex-1 min-w-0">
                <span className={`block text-[16px] truncate ${i === 0 ? 'font-bold text-text' : 'font-semibold text-text'}`}>{row.name}</span>
                {row.secondary != null && secondaryLabel && (
                  <span className="block text-[13px] text-dim mt-0.5 truncate">
                    {row.secondary} {secondaryLabel}
                  </span>
                )}
              </span>
              <span className="shrink-0 flex items-baseline gap-1">
                <span className={`font-display text-[26px] leading-none ${i === 0 ? lead : 'text-text'}`}>{row.value}</span>
                {valueLabel && <span className="text-[13px] text-dim">{valueLabel}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </AppSheet>
  )
}
