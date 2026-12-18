import { useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, MoreVertical } from 'lucide-react'
import { visibleMenuItems } from '../lib/menuItems'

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
/**
 * unitBelow puts the unit under the number instead of after it, so the
 * numbers of a list end on one right edge ("45" over "pts", "12" over
 * "spikes") instead of moving with the length of each unit.
 */
export function MarcadorStatRow({ label, name, value, unit, note, last, tone, onClick, unitBelow = false }) {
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
      {value != null && (unitBelow ? (
        <span className="shrink-0 min-w-[56px] flex flex-col items-end gap-1">
          <span className={`font-display text-[30px] leading-none tabular-nums ${tone === 'error' ? 'text-error' : 'text-accent'}`}>{value}</span>
          {unit && <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-dim leading-none">{unit}</span>}
        </span>
      ) : (
        <span className="shrink-0 flex items-baseline gap-1">
          <span className={`font-display text-[30px] leading-none ${tone === 'error' ? 'text-error' : 'text-accent'}`}>{value}</span>
          {unit && <span className="text-[13px] text-dim">{unit}</span>}
        </span>
      ))}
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
          className={`shrink-0 h-10 px-4 rounded-full border-0 text-[14px] font-semibold cursor-pointer transition-colors ${
            active === it.id ? 'bg-accent text-on-accent' : 'bg-surface text-dim'
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

/** Empty state: a Bebas line and one dim sentence, optional action under it. */
export function MarcadorEmpty({ title, text, action, className = '' }) {
  return (
    <div className={`bg-surface rounded-[18px] px-5 py-7 flex flex-col items-center text-center gap-1.5 ${className}`}>
      <span className="font-display text-[26px] leading-none text-text">{title}</span>
      {text && <span className="text-[14px] text-dim max-w-[280px]">{text}</span>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/**
 * ⋯ menu in the Marcador style: a trigger button and a card of text-only
 * items. items: [{ label, onClick, danger?, disabled?, hidden?, badge? }] or
 * the string '-' for a divider. `heading` is an optional small label on top.
 * `dot` puts a small orange dot on the trigger (something unread inside);
 * an item's `badge` is a number shown at its right end.
 */
export function MarcadorMenu({ items, heading, ariaLabel = 'More', trigger, align = 'right', dot = false, className = '' }) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(null)
  const shown = visibleMenuItems(items)
  const close = () => { setOpen(false); setExpanded(null) }
  return (
    <div className={`relative flex-shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-label={ariaLabel}
        className="relative w-11 h-11 flex items-center justify-center rounded-full text-text cursor-pointer bg-transparent border-0 active:opacity-70 lg:hover:bg-alt"
      >
        {trigger || <MoreVertical size={22} />}
        {dot && <span className="absolute top-2 right-1.5 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-bg" aria-hidden="true" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={close} />
          <MarcadorMenuCard className={`absolute top-11 z-50 ${align === 'left' ? 'left-0' : 'right-0'}`} heading={heading}>
            {shown.map((it, i) => {
              if (it === '-') return <div key={`d${i}`} className="h-px bg-line" />
              if (it.children) {
                const isOpen = expanded === it.label
                return (
                  <div key={it.label}>
                    <MarcadorMenuItem
                      expandable
                      expanded={isOpen}
                      onClick={() => setExpanded(isOpen ? null : it.label)}
                    >
                      {it.label}
                    </MarcadorMenuItem>
                    {isOpen && it.children.map(c => (
                      <MarcadorMenuItem
                        key={c.label}
                        nested
                        disabled={c.disabled}
                        onClick={() => { close(); c.onClick?.() }}
                      >
                        {c.label}
                      </MarcadorMenuItem>
                    ))}
                  </div>
                )
              }
              return (
                <MarcadorMenuItem
                  key={it.label}
                  danger={it.danger}
                  disabled={it.disabled}
                  badge={it.badge}
                  onClick={() => { close(); it.onClick?.() }}
                >
                  {it.label}
                </MarcadorMenuItem>
              )
            })}
          </MarcadorMenuCard>
        </>
      )}
    </div>
  )
}

/** The card a ⋯ menu or dropdown opens. */
export function MarcadorMenuCard({ children, heading, className = '' }) {
  return (
    <div className={`bg-surface rounded-[14px] shadow-[0_8px_32px_rgba(0,0,0,0.3)] overflow-hidden min-w-[220px] py-1 ${className}`}>
      {heading && <div className="px-4 pt-2 pb-1 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{heading}</div>}
      {children}
    </div>
  )
}

/**
 * One text-only menu item, with an optional count at its right end. An
 * expandable item (a group like Download) shows a chevron and opens its
 * nested items, indented, right under it.
 */
export function MarcadorMenuItem({ children, onClick, danger, disabled, badge, expandable, expanded, nested }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expandable ? !!expanded : undefined}
      className={`w-full min-h-12 ${nested ? 'pl-8 pr-4' : 'px-4'} flex items-center justify-between gap-3 text-left text-[15px] font-semibold bg-transparent border-0 cursor-pointer hover:bg-alt disabled:cursor-not-allowed disabled:opacity-50 ${
        danger ? 'text-error' : disabled ? 'text-dim' : 'text-text'
      }`}
    >
      <span className="min-w-0">{children}</span>
      {badge > 0 && (
        <span className="min-w-[22px] h-[22px] px-1.5 flex items-center justify-center rounded-full bg-accent text-on-accent font-display text-[16px] leading-none pt-px shrink-0">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
      {expandable && (
        <ChevronDown size={18} className={`text-dim shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      )}
    </button>
  )
}

/**
 * A row that opens in place: label (small kicker), title and an optional
 * big number; the content shows under it inside the same card.
 */
export function MarcadorExpandRow({ label, title, value, children, defaultOpen = false, last }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={last ? '' : 'border-b border-line'}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70"
      >
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          {label && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</span>}
          <span className="text-[16px] font-semibold text-text truncate">{title}</span>
        </span>
        {value != null && <span className="font-display text-[26px] leading-none text-text">{value}</span>}
        <ChevronDown size={18} className={`text-dim shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  )
}

/** Big number with a small label under it, for a row of 2–4 key figures. */
export function MarcadorFigure({ value, label, tone }) {
  const color = tone === 'accent' ? 'text-accent' : tone === 'success' ? 'text-success' : tone === 'error' ? 'text-error' : 'text-text'
  return (
    <div className="flex-1 min-w-0 flex flex-col gap-1">
      <span className={`font-display text-[34px] leading-none ${color}`}>{value}</span>
      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{label}</span>
    </div>
  )
}
