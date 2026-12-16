/**
 * Marcador building blocks for the plain screens (settings, forms, lists):
 * the top bar with a back button, the big Bebas title, grouped list cards
 * with words (no icon tiles), a switch and a bottom sheet. Same look as the
 * tournament and league screens. (File name kept so imports don't move.)
 */
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

/** Top bar: back button on the left, optional actions on the right. */
export function PageNav({ onBack, children }) {
  return (
    <div className="screen__top flex items-center gap-1 px-2 py-1.5 bg-bg text-text">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text"
        >
          <ChevronLeft size={24} />
        </button>
      )}
      <div className="flex-1" />
      {children}
    </div>
  )
}

/** Small uppercase kicker, then the 40px Bebas title. */
export function PageTitle({ eyebrow, title, subtitle, className = '' }) {
  return (
    <div className={`pt-1 pb-5 ${className}`}>
      {eyebrow && <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-0.5 truncate">{eyebrow}</div>}
      <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text break-words">{title}</h1>
      {subtitle && <p className="m-0 mt-2 text-[15px] text-dim">{subtitle}</p>}
    </div>
  )
}

/** Small group heading above a card. */
export function GroupLabel({ children, tone = 'dim' }) {
  return (
    <div className={`text-[12px] font-semibold tracking-[0.08em] uppercase mb-2 px-1 ${tone === 'error' ? 'text-error' : 'text-dim'}`}>
      {children}
    </div>
  )
}

/** Borderless 18px card whose rows are split by hairlines. */
export function GroupCard({ children, className = '' }) {
  return (
    <div className={`bg-surface rounded-[18px] overflow-hidden divide-y divide-line ${className}`}>
      {children}
    </div>
  )
}

/**
 * One row of a GroupCard: words only (Marcador has no icon tiles, so an
 * `icon` prop is ignored). With `onClick` the whole row is a button and
 * shows a chevron unless `trailing` is given.
 */
// eslint-disable-next-line no-unused-vars
export function Row({ icon, tone, label, sublabel, trailing, onClick, danger = false }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`w-full flex items-center gap-3 px-4 py-2.5 min-h-[52px] text-left bg-transparent border-0 ${onClick ? 'cursor-pointer active:opacity-70 hover:bg-alt/40 transition-colors' : ''}`}
    >
      <span className="flex-1 min-w-0">
        <span className={`block text-[16px] font-semibold leading-snug truncate ${danger ? 'text-error' : 'text-text'}`}>{label}</span>
        {sublabel && <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">{sublabel}</span>}
      </span>
      {trailing !== undefined
        ? trailing
        : onClick && <ChevronRight size={18} className={danger ? 'text-error shrink-0' : 'text-dim shrink-0'} />}
    </Tag>
  )
}

/** iOS-size switch. */
export function Switch({ on, onChange, label, tone = 'accent' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative w-[51px] h-[31px] rounded-full border-0 cursor-pointer shrink-0 transition-colors ${on ? (tone === 'free' ? 'bg-free' : 'bg-accent') : 'bg-alt'}`}
    >
      <span
        className={`absolute top-[2px] w-[27px] h-[27px] rounded-full bg-white shadow-sm transition-[left] ${on ? 'left-[22px]' : 'left-[2px]'}`}
      />
    </button>
  )
}

/** Bottom sheet with a title and a close button. */
export function Sheet({ open, title, onClose, children, tone }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-label={title} className="relative z-10 w-full max-w-[560px] max-h-[90dvh] overflow-y-auto bg-bg rounded-t-[24px] px-5 pt-3 pb-8 shadow-[0_-8px_40px_rgba(0,0,0,0.3)] md:max-h-[85dvh] md:rounded-[24px] md:px-6 md:pt-6 md:pb-6 md:shadow-[0_12px_48px_rgba(0,0,0,0.35)]">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-3 md:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h2 className={`m-0 font-display font-normal text-[30px] leading-none ${tone === 'error' ? 'text-error' : 'text-text'}`}>{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="relative w-9 h-9 rounded-full bg-surface after:absolute after:-inset-1 after:content-[''] flex items-center justify-center border-0 cursor-pointer text-dim"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** 48px text field on a surface background. */
export function TextField({ label, hint, className = '', ...inputProps }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      {label && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</span>}
      <input
        {...inputProps}
        className="w-full h-12 bg-surface rounded-[14px] px-4 text-[16px] text-text outline-none border border-transparent focus:border-accent placeholder:text-dim/60 transition-colors"
      />
      {hint && <span className="text-[13px] text-dim">{hint}</span>}
    </label>
  )
}

/** Full-width 48px button. */
export function BigButton({ children, tone = 'accent', variant = 'solid', className = '', ...props }) {
  const solid = {
    accent: 'bg-accent text-on-accent',
    error:  'bg-error text-white',
    free:   'bg-free text-on-free',
  }
  const cls = variant === 'solid'
    ? solid[tone] || solid.accent
    : `bg-surface ${tone === 'error' ? 'text-error' : 'text-text'}`
  return (
    <button
      type="button"
      {...props}
      className={`w-full h-12 rounded-[14px] font-bold text-[16px] border-0 cursor-pointer disabled:opacity-50 active:opacity-90 transition-opacity ${cls} ${className}`}
    >
      {children}
    </button>
  )
}
