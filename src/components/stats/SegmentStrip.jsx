/**
 * A row of small tappable tiles, one per point or serve, that wraps onto more
 * lines. Used by the serve detail (one tile per serve, green won / red lost).
 *
 * Each tile is a real <button> with hit-slop, so the look stays compact while
 * the touch target stays usable. The selected tile grows and gets a ring.
 *
 * Props:
 *   items        Array<{ key, colorClass, ariaLabel, label? }>
 *                  colorClass = Tailwind bg-* class for the tile
 *                  label      = accepted for older callers; tiles are too small
 *                               for readable text, so it is used as a tooltip
 *   selectedKey  string|null  — currently-selected tile key
 *   onSelect     fn(key)      — toggles selection: passes null when deselecting
 *   size         "xs"|"sm"|"md" — tile size; default "sm"
 *   className    string       — extra classes on the outer wrapper
 */
const SIZES = {
  xs: { tile: "w-[6px] h-[6px] rounded-[2px]",  gap: "gap-[3px]", hit: "p-1 -m-1" },
  sm: { tile: "w-2.5 h-2.5 rounded-[3px]",      gap: "gap-1",     hit: "p-1 -m-1" },
  md: { tile: "w-3.5 h-3.5 rounded-[4px]",      gap: "gap-1.5",   hit: "p-1.5 -m-1.5" },
};

export default function SegmentStrip({
  items,
  selectedKey = null,
  onSelect,
  size = "sm",
  className = "",
}) {
  const s = SIZES[size] ?? SIZES.sm;
  return (
    <div className={`flex flex-wrap ${s.gap} ${className}`}>
      {items.map(it => {
        const isSelected = selectedKey === it.key;
        return (
          <button
            key={it.key}
            type="button"
            onClick={() => onSelect?.(isSelected ? null : it.key)}
            aria-label={it.ariaLabel}
            aria-pressed={isSelected}
            title={it.label || undefined}
            className={`${s.hit} bg-transparent border-0 cursor-pointer flex items-center justify-center focus-visible:outline-none rounded`}
          >
            <span
              className={`${s.tile} ${it.colorClass} block transition-transform duration-150 motion-reduce:transition-none ${isSelected ? "ring-2 ring-text ring-offset-2 ring-offset-alt scale-125 relative z-10" : ""}`}
            />
          </button>
        );
      })}
    </div>
  );
}
