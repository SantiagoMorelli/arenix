/**
 * Tabs for the lab. Each direction uses ONE tab style for both the main tabs
 * and the sub-tabs (groups / knockout); `size="sub"` only makes it smaller.
 */
export default function LabTabs({ dir, items, active, onChange, size = 'main' }) {
  const sub = size === 'sub'

  if (dir === 'clean' || dir === 'mix') {
    // iOS segmented control.
    return (
      <div className={`flex bg-(--l-surface2) rounded-[10px] p-0.5 ${sub ? 'mb-4' : 'mx-4 mb-4'}`}>
        {items.map(it => (
          <button
            key={it.id}
            onClick={() => onChange(it.id)}
            className={`flex-1 ${sub ? 'h-8 text-[13px]' : 'h-9 text-[14px]'} rounded-lg border-0 font-semibold cursor-pointer transition-colors ${
              active === it.id ? 'bg-(--l-surface) text-(--l-text) shadow-sm' : 'bg-transparent text-(--l-dim)'
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>
    )
  }

  if (dir === 'dense') {
    // Underline tabs, edge to edge.
    return (
      <div className={`flex border-b border-(--l-line) ${sub ? 'mb-3 -mx-3 px-3' : 'bg-(--l-surface) px-1'}`}>
        {items.map(it => (
          <button
            key={it.id}
            onClick={() => onChange(it.id)}
            className={`${sub ? 'px-3 h-10 text-[13px]' : 'flex-1 h-12 text-[14px]'} bg-transparent border-0 border-b-2 font-semibold cursor-pointer -mb-px ${
              active === it.id ? 'border-(--l-accent) text-(--l-accent)' : 'border-transparent text-(--l-dim)'
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>
    )
  }

  if (dir === 'beach') {
    // Filled pills, condensed uppercase.
    return (
      <div className={`flex gap-2 overflow-x-auto no-scrollbar ${sub ? 'mb-4' : 'px-4 mb-4'}`}>
        {items.map(it => (
          <button
            key={it.id}
            onClick={() => onChange(it.id)}
            className={`lab-display shrink-0 ${sub ? 'h-9 px-4 text-[16px]' : 'h-11 px-5 text-[19px]'} rounded-full border-0 font-bold uppercase tracking-wide cursor-pointer ${
              active === it.id ? 'bg-(--l-text) text-(--l-bg)' : 'bg-(--l-surface2) text-(--l-dim)'
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>
    )
  }

  // tidy: the current PillTabs look, used everywhere.
  return (
    <div className={`flex bg-(--l-surface2) rounded-xl p-1 ${sub ? 'mb-4' : 'mx-4 mb-4'}`}>
      {items.map(it => (
        <button
          key={it.id}
          onClick={() => onChange(it.id)}
          className={`flex-1 ${sub ? 'h-8' : 'h-9'} rounded-lg border-0 text-[13px] font-semibold cursor-pointer ${
            active === it.id ? 'bg-(--l-surface) text-(--l-accent) shadow-sm' : 'bg-transparent text-(--l-dim)'
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}
