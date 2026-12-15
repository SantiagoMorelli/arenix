import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft } from 'lucide-react'

/**
 * New Tailwind-based UI primitives.
 * These will replace the old inline-style components in ui.jsx (kept untouched for now).
 *
 * Design constants (from CLAUDE.md):
 *   Card:    12px radius · 12px/14px padding · bg-surface border-line
 *   Badge:   10px · uppercase · font-bold · pill
 *   Button:  14px · full-width · rounded-xl · min-h-[44px]
 *   Label:   12px · uppercase · font-bold · tracking-wide
 *   Touch:   min 44px
 */

/* ─── AppCard ─────────────────────────────────────────────────────────────── */
/**
 * Props:
 *   children   ReactNode
 *   className  string   — extra Tailwind classes
 *   onClick    fn       — makes the card clickable
 *   gradient   boolean  — surface→alt diagonal gradient background
 */
export function AppCard({ children, className = '', onClick, gradient = false }) {
  const bg = gradient
    ? 'bg-gradient-to-br from-surface to-alt'
    : 'bg-surface'

  return (
    <div
      className={`${bg} rounded-[14px] border border-line p-3 ${onClick ? 'cursor-pointer tap hover:border-dim/40' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

/* ─── AppBadge ────────────────────────────────────────────────────────────── */
/**
 * Props:
 *   text     string
 *   variant  "accent" | "free" | "success" | "error" | "dim"
 */
const BADGE_VARIANTS = {
  accent:  'bg-accent/15 text-accent',
  free:    'bg-free/15 text-free',
  success: 'bg-success/15 text-success',
  error:   'bg-error/15 text-error',
  dim:     'bg-alt text-dim',
}

export function AppBadge({ text, variant = 'dim' }) {
  return (
    <span
      className={`inline-block text-[10px] font-bold uppercase tracking-[0.5px] px-2 py-[3px] rounded-md ${BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.dim}`}
    >
      {text}
    </span>
  )
}

/* ─── AppButton ───────────────────────────────────────────────────────────── */
/**
 * Props:
 *   children  ReactNode
 *   onClick   fn
 *   variant   "accent" | "free" | "success" | "error" | "outline"
 *   disabled  boolean
 *   className string
 */
const BTN_VARIANTS = {
  accent:  'bg-accent text-white hover:bg-accent/90',
  free:    'bg-free text-white hover:bg-free/90',
  success: 'bg-success text-white hover:bg-success/90',
  error:   'bg-error text-white hover:bg-error/90',
  outline: 'border border-line text-text bg-transparent hover:bg-alt',
}

export function AppButton({
  children,
  onClick,
  variant = 'accent',
  disabled = false,
  className = '',
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        w-full min-h-[44px] rounded-xl
        flex items-center justify-center
        text-[14px] font-bold
        transition-[transform,background-color,opacity] duration-150
        ${BTN_VARIANTS[variant] ?? BTN_VARIANTS.accent}
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-[.98]'}
        ${className}
      `}
    >
      {children}
    </button>
  )
}

/* ─── SectionLabel ────────────────────────────────────────────────────────── */
/**
 * Props:
 *   children  ReactNode
 *   color     "dim" | "accent" | "free" | "success"
 */
const LABEL_COLORS = {
  dim:     'text-dim',
  accent:  'text-accent',
  free:    'text-free',
  success: 'text-success',
}

export function SectionLabel({ children, color = 'dim' }) {
  return (
    <div
      className={`text-[12px] font-bold tracking-wide uppercase mb-2.5 ${LABEL_COLORS[color] ?? LABEL_COLORS.dim}`}
    >
      {children}
    </div>
  )
}

/* ─── Label ──────────────────────────────────────────────────────────────── */
/**
 * Accessible form label.
 * Props:
 *   htmlFor   string  — id of the associated input
 *   children  ReactNode
 *   className string  — optional extra classes
 */
export function Label({ htmlFor, children, className = '' }) {
  return (
    <label
      htmlFor={htmlFor}
      className={`text-[11px] font-semibold tracking-[0.4px] uppercase text-dim mb-1 block ${className}`}
    >
      {children}
    </label>
  )
}

/* ─── BottomNav ───────────────────────────────────────────────────────────── */
/**
 * Props:
 *   items   Array<{ id: string, icon: ReactNode, label: string }>
 *   active  string   — id of the active tab
 *   onChange  fn(id) — called when a tab is tapped
 */
export function BottomNav({ items, active, onChange }) {
  return (
    <div className="screen__bottom flex border-t border-line bg-surface pt-1.5 pb-0.5">
      {items.map(item => (
        <button
          key={item.id}
          onClick={() => onChange?.(item.id)}
          className={`
            flex-1 flex flex-col items-center gap-0.5
            min-h-[44px] py-1
            cursor-pointer bg-transparent border-0
            transition-[color,transform] active:scale-95
            ${active === item.id ? '' : 'hover:[&>span]:text-text'}
          `}
        >
          {/* Icon — colour applied by parent via className on the svg */}
          <span className={active === item.id ? 'text-accent' : 'text-dim'}>
            {item.icon}
          </span>
          <span
            className={`text-[10px] font-semibold ${active === item.id ? 'text-accent' : 'text-dim'}`}
          >
            {item.label}
          </span>
        </button>
      ))}
    </div>
  )
}

/* ─── PillTabs ────────────────────────────────────────────────────────────── */
/**
 * Pill-style tab switcher (matches wireframe 02 / tournament standings header).
 * Props:
 *   items   Array<{ id: string, label: string }>
 *   active  string   — id of active tab
 *   onChange fn(id)
 *   accent  "accent" | "free"  — highlight color for the active pill (default: accent)
 *   className string  — extra classes for the container (e.g. to override margin)
 */
const PILL_ACTIVE_COLOR = {
  accent: 'text-accent',
  free:   'text-free',
}

export function PillTabs({ items, active, onChange, accent = 'accent', className = 'mx-4 mb-3.5' }) {
  const activeColor = PILL_ACTIVE_COLOR[accent] ?? PILL_ACTIVE_COLOR.accent
  return (
    <div className={`flex bg-alt rounded-[10px] p-[3px] flex-shrink-0 ${className}`}>
      {items.map(item => (
        <button
          key={item.id}
          onClick={() => onChange(item.id)}
          className={`
            flex-1 py-2 rounded-lg text-[11px] font-semibold cursor-pointer border-0
            transition-all
            ${active === item.id ? `bg-surface ${activeColor} shadow-sm` : 'bg-transparent text-dim hover:text-text'}
          `}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

/* ─── AppToast ────────────────────────────────────────────────────────────── */
/**
 * Imperative error/success/info toast. Separate from NotificationToast which
 * handles inbound push notifications with tap-to-navigate behaviour.
 *
 * Props:
 *   toast      { id, variant, title, body? } | null
 *     variant  "error" | "success" | "info"
 *   onDismiss  fn — called when the toast auto-dismisses or is tapped
 */
const TOAST_VARIANTS = {
  error:   { icon: '⚠️', chipCls: 'bg-error/15 text-error',   autoDismissMs: 5000 },
  success: { icon: '✓',  chipCls: 'bg-success/15 text-success', autoDismissMs: 3500 },
  info:    { icon: 'ℹ',  chipCls: 'bg-accent/15 text-accent', autoDismissMs: 3500 },
}

export function AppToast({ toast, onDismiss }) {
  const timerRef = useRef(null)
  const visible  = !!toast
  const meta     = toast ? (TOAST_VARIANTS[toast.variant] ?? TOAST_VARIANTS.info) : null

  useEffect(() => {
    if (!toast) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(onDismiss, meta.autoDismissMs)
    return () => clearTimeout(timerRef.current)
  }, [toast, onDismiss, meta?.autoDismissMs])

  return (
    <div
      className={`fixed top-[max(1rem,env(safe-area-inset-top))] left-4 right-4 sm:left-1/2 sm:right-auto sm:w-[448px] sm:-translate-x-1/2 z-[60] transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      {toast && (
        <div
          onClick={onDismiss}
          className="bg-surface border border-line rounded-2xl px-3 py-2.5 flex gap-2.5 items-center shadow-[0_8px_32px_rgba(0,0,0,0.35)] cursor-pointer"
        >
          <div className={`w-9 h-9 rounded-[10px] flex-shrink-0 flex items-center justify-center text-[16px] ${meta.chipCls}`}>
            {meta.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-bold text-text leading-snug">{toast.title}</div>
            {toast.body && <div className="text-[11px] text-dim truncate">{toast.body}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── PageHeader ──────────────────────────────────────────────────────────── */
/**
 * Sticky top bar used on detail / profile screens.
 * Props:
 *   title      string
 *   onBack     fn | null  — renders a back chevron when provided
 *   rightSlot  ReactNode  — optional icon button(s) on the right
 */
export function PageHeader({ title, onBack, rightSlot }) {
  return (
    <div className="screen__top flex items-center gap-2 px-4 bg-surface border-b border-line flex-shrink-0 min-h-[52px]">
      {onBack ? (
        <button
          onClick={onBack}
          className="w-[38px] h-[38px] rounded-xl bg-alt text-text flex items-center justify-center cursor-pointer border-0 transition active:scale-95 hover:bg-line flex-shrink-0"
          aria-label="Back"
        >
          <ChevronLeft size={18} strokeWidth={2.5} />
        </button>
      ) : (
        <div className="w-[38px] flex-shrink-0" />
      )}
      <span className="flex-1 text-center text-[15px] font-bold text-text tracking-tight">{title}</span>
      {rightSlot ? (
        <div className="flex-shrink-0">{rightSlot}</div>
      ) : (
        <div className="w-[38px] flex-shrink-0" />
      )}
    </div>
  )
}

/* ─── AppSheet ────────────────────────────────────────────────────────────── */
/**
 * Bottom sheet primitive. Slides up from the bottom with a scrim. Mirrors the
 * pattern used in AddPlayerSheet, but centralises it so any drill-down sheet
 * can reuse it without duplicating the markup.
 *
 * Props:
 *   open      boolean
 *   onClose   fn        — called when scrim or close button is tapped
 *   title     string?   — optional header text
 *   icon      ReactNode? — optional icon on the left of the title
 *   children  ReactNode
 */
export function AppSheet({ open, onClose, title, icon, children }) {
  if (!open) return null
  // Portal to <body>: ancestors with overflow/transform (e.g. .screen__body's
  // momentum scrolling) would otherwise clip the fixed overlay on iOS.
  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] overlay-enter" onClick={onClose} />
      <div className="sheet-enter relative z-[151] w-full sm:max-w-[480px] bg-surface rounded-t-[20px] border-t border-x border-line px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto shadow-[0_-12px_40px_rgba(0,0,0,0.35)]">
        <div className="w-9 h-1 bg-line rounded-full mx-auto mb-3" />
        {(title || icon) && (
          <div className="flex items-center gap-2 mb-3">
            {icon && <div className="flex-shrink-0">{icon}</div>}
            <div className="flex-1 text-[15px] font-bold text-text leading-tight">{title}</div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-alt flex items-center justify-center text-dim hover:text-text cursor-pointer border-0 flex-shrink-0 transition active:scale-90"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ─── ConfirmModal ────────────────────────────────────────────────────────── */
/**
 * Full-screen confirmation modal for destructive or important actions.
 * Replaces window.confirm/window.alert so dialogs work in PWA standalone mode.
 *
 * Props:
 *   open            boolean
 *   title           string
 *   message         string
 *   confirmLabel    string   — button label (default: "Confirmar")
 *   confirmVariant  string   — "error" for destructive, "accent" for neutral
 *   onConfirm       fn       — called when the confirm button is tapped
 *   onCancel        fn       — called when cancel or backdrop is tapped
 */
export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'error',
  onConfirm,
  onCancel,
}) {
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center px-5">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] overlay-enter"
        onClick={onCancel}
      />
      <div role="alertdialog" aria-modal="true" className="pop-enter relative z-[201] w-full max-w-sm bg-surface rounded-[20px] border border-line shadow-[0_8px_40px_rgba(0,0,0,0.5)] p-5">
        <div className="text-[16px] font-bold text-text leading-snug mb-2">{title}</div>
        <div className="text-[13px] text-dim leading-relaxed mb-5">{message}</div>
        <div className="flex gap-3">
          <AppButton
            variant="outline"
            onClick={onCancel}
            className="flex-1"
          >
            Cancel
          </AppButton>
          <AppButton
            variant={confirmVariant}
            onClick={onConfirm}
            className="flex-1"
          >
            {confirmLabel}
          </AppButton>
        </div>
      </div>
    </div>,
    document.body
  )
}

/* ─── IconButton ──────────────────────────────────────────────────────────── */
/**
 * Props:
 *   children  ReactNode   — icon to display
 *   onClick   fn
 *   badge     number      — optional notification count shown as red dot
 */
export function IconButton({ children, onClick, badge, ariaLabel }) {
  return (
    <div className="relative inline-flex">
      <button
        onClick={onClick}
        aria-label={ariaLabel}
        className="
          w-[38px] h-[38px] rounded-xl
          bg-alt text-text
          flex items-center justify-center
          cursor-pointer border-0
          transition hover:bg-line active:scale-95
        "
      >
        {children}
      </button>

      {badge != null && badge > 0 && (
        <span
          className="
            absolute -top-1 -right-1
            min-w-[16px] h-4 px-0.5
            rounded-full bg-error
            text-white text-[9px] font-bold
            flex items-center justify-center
          "
        >
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </div>
  )
}

/* ─── BallSpinner ─────────────────────────────────────────────────────────── */
/**
 * Arenix loading spinner: the logo's volleyball spinning inside its halo.
 * Same drawing as the LandingMark brand logo, with the ball group animated.
 *
 * Props:
 *   size   number — rendered width/height in px (default 36)
 *   color  string — CSS color of the ball (default accent token).
 *                   Use 'var(--c-free)' on free-play screens, '#fff' inside
 *                   filled buttons. Strokes thicken at small sizes so the
 *                   ball stays legible inside buttons.
 */
export function BallSpinner({ size = 36, color = 'var(--c-accent)' }) {
  const sw = size < 24 ? 2.6 : 1.6
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" role="status" aria-label="Loading">
      <circle cx="16" cy="16" r="14" fill={`color-mix(in srgb, ${color} 18%, transparent)`} />
      <g className="animate-ball-spin">
        <circle cx="16" cy="16" r="9" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        <path d="M7 16 Q 16 6 25 16" stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round" />
        <path d="M7 16 Q 16 26 25 16" stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round" />
        <line x1="16" y1="7" x2="16" y2="25" stroke={color} strokeWidth={sw} strokeLinecap="round" />
      </g>
    </svg>
  )
}

/* ─── BrandMark ───────────────────────────────────────────────────────────── */
/**
 * Arenix logo: volleyball inside an accent halo. Static twin of BallSpinner.
 * Props:
 *   size  number — px (default 26)
 */
export function BrandMark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="color-mix(in srgb, var(--c-accent) 18%, transparent)" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="var(--c-accent)" strokeWidth="1.6" />
      <path d="M7 16 Q 16 6 25 16" stroke="var(--c-accent)" strokeWidth="1.6" fill="none" />
      <path d="M7 16 Q 16 26 25 16" stroke="var(--c-accent)" strokeWidth="1.6" fill="none" />
      <line x1="16" y1="7" x2="16" y2="25" stroke="var(--c-accent)" strokeWidth="1.6" />
    </svg>
  )
}

/* ─── BrandLockup ─────────────────────────────────────────────────────────── */
/** Mark + "ARENIX" wordmark (Bebas) + optional tagline, centred. Auth screens. */
export function BrandLockup({ tagline }) {
  return (
    <div className="flex flex-col items-center mb-8">
      <div className="flex items-center gap-2.5">
        <BrandMark size={40} />
        <span className="font-display text-[40px] leading-none tracking-[2px] text-text">ARENIX</span>
      </div>
      {tagline && <div className="text-[13px] text-dim mt-2">{tagline}</div>}
    </div>
  )
}
