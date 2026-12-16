/**
 * Tabs in the Marcador style: rounded pills, the selected one in orange.
 * Used for main tabs and sub-tabs (`size="sub"` is a little smaller).
 * When there are more tabs than fit, it scrolls sideways.
 */
export default function SegmentedTabs({ items, active, onChange, size = 'main', className = '' }) {
  const sub = size === 'sub'
  return (
    <div className={`overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      <div className="flex w-max gap-2">
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`shrink-0 whitespace-nowrap rounded-full border-0 font-semibold cursor-pointer transition-colors ${
              sub ? 'h-9 px-3.5 text-[13px]' : 'h-10 px-4 text-[14px]'
            } ${active === item.id ? 'bg-accent text-on-accent' : 'bg-surface text-dim'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
