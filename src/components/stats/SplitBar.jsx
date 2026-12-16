/**
 * One horizontal bar split into coloured parts that add up to 100%, with an
 * optional legend in words under it ("Aces 2 · Won rally 5 …"). Pure
 * Tailwind, tokens only.
 *
 * Props:
 *   segments  Array<{ value: number, color: string, label?: string }>
 *             — `value` is a raw count (widths are normalized to the total);
 *               `color` is a bg-* token class (e.g. 'bg-success');
 *               `label` is the legend word.
 *   legend    boolean  — render the legend (default true)
 *   height    string   — Tailwind height class for the bar (default 'h-[8px]')
 *   minPct    number   — minimum visible width % for any non-zero segment (default 2)
 */
export default function SplitBar({
  segments = [],
  legend = true,
  height = 'h-[8px]',
  minPct = 2,
}) {
  const total = segments.reduce((s, seg) => s + Math.max(0, seg.value || 0), 0)

  return (
    <div>
      <div className={`${height} bg-alt rounded-full overflow-hidden flex gap-[2px]`}>
        {total > 0 &&
          segments.map((seg, i) => {
            const v = Math.max(0, seg.value || 0)
            if (v === 0) return null
            const pct = Math.max(minPct, (v / total) * 100)
            return (
              <div
                key={i}
                className={`h-full ${seg.color}`}
                style={{ width: `${pct}%` }}
                title={seg.label ? `${seg.label}: ${v}` : `${v}`}
              />
            )
          })}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2.5">
          {segments.map((seg, i) => (
            <span key={i} className="flex items-center gap-1.5 text-[13px] text-dim">
              <span className={`w-2.5 h-2.5 rounded-full ${seg.color}`} />
              {seg.label}
              <span className="text-text font-semibold">{Math.max(0, seg.value || 0)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
