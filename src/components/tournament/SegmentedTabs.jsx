/**
 * Tabs in the Marcador style. Three looks are on trial in the preview, picked
 * with ?tabs= in the address (line, soft or text); "line" is the default:
 * - line: plain labels on a hairline, the selected one with an orange bar under it
 * - soft: the selected label sits on a grey pill, no orange
 * - text: plain labels, the selected one in orange and bold
 * `size="sub"` is a little smaller. When there are more tabs than fit, it
 * scrolls sideways.
 */
const STYLES = ['line', 'soft', 'text']
const fromUrl = typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('tabs')
  : null
const LOOK = STYLES.includes(fromUrl) ? fromUrl : 'line'

export default function SegmentedTabs({ items, active, onChange, size = 'main', className = '' }) {
  const sub = size === 'sub'
  const text = sub ? 'text-[13px]' : 'text-[15px]'

  if (LOOK === 'line') {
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
                className={`relative shrink-0 whitespace-nowrap bg-transparent border-0 px-0 cursor-pointer transition-colors ${sub ? 'h-9' : 'h-11'} ${text} ${on ? 'font-bold text-text' : 'font-semibold text-dim'}`}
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

  return (
    <div className={`overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      <div className={`flex w-max ${LOOK === 'text' ? 'gap-6' : 'gap-1'}`} role="tablist">
        {items.map(item => {
          const on = active === item.id
          const look = LOOK === 'soft'
            ? `rounded-full ${sub ? 'px-3.5' : 'px-4'} ${on ? 'bg-surface text-text font-bold' : 'bg-transparent text-dim font-semibold'}`
            : `px-0 bg-transparent ${on ? 'text-accent font-bold' : 'text-dim font-semibold'}`
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(item.id)}
              className={`shrink-0 whitespace-nowrap border-0 cursor-pointer transition-colors ${sub ? 'h-9' : 'h-10'} ${text} ${look}`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
