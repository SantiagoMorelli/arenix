/**
 * Segmented control used on the tournament screen, for the main tabs
 * (Standings / Matches / Stats) and the sub-tabs (groups / knockout).
 * `size="sub"` only makes it a little smaller. When there are more tabs
 * than fit, it scrolls sideways.
 */
export default function SegmentedTabs({ items, active, onChange, size = 'main', className = '' }) {
  const sub = size === 'sub'
  return (
    <div className={`overflow-x-auto [scrollbar-width:none] ${className}`}>
      <div className="flex min-w-full w-max bg-alt rounded-[10px] p-0.5">
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`flex-1 shrink-0 whitespace-nowrap px-3 rounded-lg border-0 font-semibold cursor-pointer transition-colors ${
              sub ? 'h-8 text-[13px]' : 'h-9 text-[14px]'
            } ${active === item.id ? 'bg-surface text-text shadow-sm' : 'bg-transparent text-dim'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
