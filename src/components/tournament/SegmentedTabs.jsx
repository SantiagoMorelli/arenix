/**
 * Tabs in the Marcador style: plain labels on a hairline, the selected one
 * bold with a short orange bar under it. Used for main tabs and sub-tabs
 * (`size="sub"` is a little smaller). When there are more tabs than fit, it
 * scrolls sideways.
 */
export default function SegmentedTabs({ items, active, onChange, size = 'main', className = '' }) {
  const sub = size === 'sub'
  return (
    <div className={`overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-line ${className}`}>
      <div className="flex w-max gap-6" role="tablist">
        {items.map(item => {
          const on = active === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(item.id)}
              className={`relative shrink-0 whitespace-nowrap bg-transparent border-0 px-0 cursor-pointer transition-colors ${sub ? 'h-9 text-[13px]' : 'h-11 text-[15px]'} ${on ? 'font-bold text-text' : 'font-semibold text-dim'}`}
            >
              {item.label}
              <span className={`absolute left-0 right-0 -bottom-px h-[3px] rounded-full ${on ? 'bg-accent' : 'bg-transparent'}`} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
