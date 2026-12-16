import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Marcador style building blocks, shared by the tournament and league
 * screens: a scoreboard look with big Bebas titles and numbers, one main
 * card on top, and everything secondary one tap away. Colours come from the
 * theme tokens, so light and dark mode both work.
 */

/** Section heading: Bebas title with an optional small note on the right. */
export function MarcadorTitle({ children, aside, className = '' }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 mb-2 ${className}`}>
      <h2 className="m-0 font-display font-normal text-[28px] leading-none text-text">{children}</h2>
      {aside && <span className="text-[12px] font-semibold text-dim shrink-0">{aside}</span>}
    </div>
  )
}

/** Small uppercase label used inside cards. */
export function MarcadorLabel({ children, className = '' }) {
  return (
    <span className={`block text-[12px] font-semibold tracking-[0.08em] uppercase ${className}`}>{children}</span>
  )
}

/** One line that opens something else ("All matches", "Stats", …). */
export function MarcadorRow({ label, aside, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-[52px] flex items-center justify-between gap-3 border-0 border-t border-line bg-transparent text-text text-[15px] font-semibold cursor-pointer text-left active:opacity-70"
    >
      <span className="min-w-0 truncate">
        {label}
        {aside != null && <span className="text-dim font-medium"> · {aside}</span>}
      </span>
      <ChevronRight size={20} className="text-dim shrink-0" />
    </button>
  )
}

/** Header of a detail view opened from a row: back to the main view + title. */
export function MarcadorSubHeader({ backLabel, title, onBack }) {
  return (
    <div className="px-4 mb-4">
      <button
        type="button"
        onClick={onBack}
        className="h-11 -ml-1.5 flex items-center gap-0.5 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
      >
        <ChevronLeft size={20} /> {backLabel}
      </button>
      <h2 className="m-0 font-display font-normal text-[34px] leading-none text-text">{title}</h2>
    </div>
  )
}

/** ▲3 / ▼1 / – for places moved. */
export function PlaceChange({ delta }) {
  if (delta == null) return null
  if (delta > 0) return <span className="text-[13px] font-bold text-success" aria-label={`Up ${delta}`}>▲{delta}</span>
  if (delta < 0) return <span className="text-[13px] font-bold text-error" aria-label={`Down ${-delta}`}>▼{-delta}</span>
  return <span className="text-[13px] text-dim" aria-label="No change">–</span>
}

/**
 * One scoreboard line in a list: a small label, who holds it, an optional
 * note and an optional big number. Used for awards, records and highlights.
 * tone="error" paints the number red (for the funny awards).
 */
export function MarcadorStatRow({ label, name, value, unit, note, last, tone, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left ${onClick ? 'cursor-pointer active:opacity-70' : ''} ${last ? '' : 'border-b border-line'}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase ${tone === 'error' ? 'text-error' : 'text-dim'}`}>{label}</span>
        <span className="text-[16px] font-semibold text-text truncate">{name}</span>
        {note && <span className="text-[13px] text-dim truncate">{note}</span>}
      </span>
      {value != null && (
        <span className="shrink-0 flex items-baseline gap-1">
          <span className={`font-display text-[30px] leading-none ${tone === 'error' ? 'text-error' : 'text-accent'}`}>{value}</span>
          {unit && <span className="text-[13px] text-dim">{unit}</span>}
        </span>
      )}
      {onClick && <ChevronRight size={18} className="text-dim shrink-0" />}
    </Tag>
  )
}

/** A surface card holding MarcadorStatRows. */
export function MarcadorList({ children, className = '' }) {
  return <div className={`bg-surface rounded-[18px] px-4 ${className}`}>{children}</div>
}

/** Horizontal pills to pick one part of a list (a group, the knockout). */
export function MarcadorPills({ items, active, onChange, className = '' }) {
  return (
    <div className={`flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {items.map(it => (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          className={`shrink-0 h-9 px-4 rounded-full border-0 text-[14px] font-semibold cursor-pointer transition-colors ${
            active === it.id ? 'bg-accent text-white' : 'bg-surface text-dim'
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}
