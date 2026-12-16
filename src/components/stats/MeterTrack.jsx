/**
 * A spectrum gauge in the Marcador style: kicker title and a Bebas value on
 * top, a track with a marker placed by `value`, and a word at each end
 * ("Safe … Gambler"). Pure Tailwind, tokens only.
 *
 * Props:
 *   value       number  — fraction in [0, 1]; 0 sits at the left pole, 1 at the right
 *   leftLabel   string  — word under the left end (the "low" pole)
 *   rightLabel  string  — word under the right end (the "high" pole)
 *   valueText   string  — the number shown on the right of the title (e.g. "32%")
 *   color       string  — bg-* token for the marker (default 'bg-text')
 *   gradient    boolean — tint the track success→error left to right (default false)
 *   icon        node    — accepted for older callers and not shown (words over icons)
 *   title       string  — small uppercase label above the track
 */
export default function MeterTrack({
  value = 0,
  leftLabel,
  rightLabel,
  valueText,
  color = 'bg-text',
  gradient = false,
  title,
}) {
  const pct = Math.max(0, Math.min(1, value || 0)) * 100

  return (
    <div className="bg-alt rounded-[14px] px-3.5 py-3">
      {(title || valueText != null) && (
        <div className="flex items-baseline justify-between gap-3 mb-3">
          {title && (
            <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{title}</span>
          )}
          {valueText != null && (
            <span className="font-display text-[26px] leading-none text-text">{valueText}</span>
          )}
        </div>
      )}

      {/* Track + marker */}
      <div className="relative h-[6px] rounded-full bg-bg">
        {gradient && (
          <div className="absolute inset-0 rounded-full opacity-80 bg-gradient-to-r from-success via-accent to-error" />
        )}
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pct}%` }}
        >
          <span className={`block w-4 h-4 rounded-full border-[3px] border-alt ${color}`} />
        </div>
      </div>

      <div className="flex justify-between mt-2 text-[12px] font-semibold text-dim">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  )
}
