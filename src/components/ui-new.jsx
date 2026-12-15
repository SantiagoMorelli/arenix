import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react'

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
      className={`${bg} rounded-[18px] p-3.5 ${onClick ? 'cursor-pointer active:opacity-80 transition-opacity' : ''} ${className}`}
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
      className={`inline-block text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.dim}`}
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
  outline: 'bg-alt text-text hover:bg-alt/80',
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
        w-full min-h-[48px] rounded-[14px] border-0
        flex items-center justify-center gap-2
        text-[16px] font-bold
        transition-opacity
        ${BTN_VARIANTS[variant] ?? BTN_VARIANTS.accent}
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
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
// Mixto: section headings are plain text colour whatever the old colour
// prop said; colour is kept for numbers and badges.
const LABEL_COLORS = {
  dim:     'text-text',
  accent:  'text-text',
  free:    'text-text',
  success: 'text-text',
  error:   'text-error',
}

export function SectionLabel({ children, color = 'dim' }) {
  return (
    <div
      className={`text-[18px] font-bold tracking-tight leading-tight mb-2.5 ${LABEL_COLORS[color] ?? LABEL_COLORS.dim}`}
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
      className={`text-[14px] font-semibold text-text mb-1.5 block ${className}`}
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
            transition-colors
          `}
        >
          {/* Icon — colour applied by parent via className on the svg */}
          <span className={active === item.id ? 'text-accent' : 'text-dim'}>
            {item.icon}
          </span>
          <span
            className={`text-[12px] font-semibold ${active === item.id ? 'text-accent' : 'text-dim'}`}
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
// Mixto: the selected segment reads in the text colour, like SegmentedTabs.
const PILL_ACTIVE_COLOR = {
  accent: 'text-text',
  free:   'text-text',
}

export function PillTabs({ items, active, onChange, accent = 'accent', className = 'mx-4 mb-3.5' }) {
  const activeColor = PILL_ACTIVE_COLOR[accent] ?? PILL_ACTIVE_COLOR.accent
  return (
    <div className={`flex bg-alt rounded-[10px] p-0.5 flex-shrink-0 ${className}`}>
      {items.map(item => (
        <button
          key={item.id}
          onClick={() => onChange(item.id)}
          className={`
            flex-1 h-9 px-2 rounded-lg text-[14px] font-semibold cursor-pointer border-0 whitespace-nowrap
            transition-all
            ${active === item.id ? `bg-surface ${activeColor} shadow-sm` : 'bg-transparent text-dim'}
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
  error:   { icon: AlertCircle,  chipCls: 'bg-error/15 text-error',   autoDismissMs: 5000 },
  success: { icon: CheckCircle2, chipCls: 'bg-success/15 text-success', autoDismissMs: 3500 },
  info:    { icon: Info,         chipCls: 'bg-accent/15 text-accent', autoDismissMs: 3500 },
}

export function AppToast({ toast, onDismiss }) {
  const timerRef = useRef(null)
  const visible  = !!toast
  const meta     = toast ? (TOAST_VARIANTS[toast.variant] ?? TOAST_VARIANTS.info) : null
  const ToastIcon = meta?.icon

  useEffect(() => {
    if (!toast) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(onDismiss, meta.autoDismissMs)
    return () => clearTimeout(timerRef.current)
  }, [toast, onDismiss, meta?.autoDismissMs])

  return (
    <div
      className={`fixed top-4 left-4 right-4 z-[60] transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      {toast && (
        <div
          onClick={onDismiss}
          className="bg-surface rounded-[18px] px-3.5 py-3 flex gap-3 items-center shadow-[0_8px_32px_rgba(0,0,0,0.35)] cursor-pointer"
        >
          <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center ${meta.chipCls}`}>
            <ToastIcon size={19} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-semibold text-text leading-snug">{toast.title}</div>
            {toast.body && <div className="text-[13px] text-dim truncate">{toast.body}</div>}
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
          className="w-[38px] h-[38px] rounded-xl bg-alt flex items-center justify-center cursor-pointer border-0 transition-opacity active:opacity-70 flex-shrink-0"
          aria-label="Back"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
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
    <div className="fixed inset-0 z-[150] flex items-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-[151] w-full bg-surface rounded-t-[24px] px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto shadow-2xl">
        <div className="w-9 h-1 bg-line rounded-full mx-auto mb-3" />
        {(title || icon) && (
          <div className="flex items-center gap-2 mb-3">
            {icon && <div className="flex-shrink-0">{icon}</div>}
            <div className="flex-1 text-[20px] font-bold text-text leading-tight tracking-tight">{title}</div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-alt flex items-center justify-center text-dim cursor-pointer border-0 flex-shrink-0"
              aria-label="Close"
            >
              <X size={18} />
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
        className="absolute inset-0 bg-black/60"
        onClick={onCancel}
      />
      <div className="relative z-[201] w-full max-w-sm bg-surface rounded-[22px] shadow-[0_8px_40px_rgba(0,0,0,0.5)] p-5">
        <div className="text-[20px] font-bold text-text leading-snug tracking-tight mb-2">{title}</div>
        <div className="text-[15px] text-dim leading-relaxed mb-5">{message}</div>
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
          w-10 h-10 rounded-full
          bg-alt
          flex items-center justify-center
          cursor-pointer border-0
          transition-opacity active:opacity-70
        "
      >
        {children}
      </button>

      {badge != null && badge > 0 && (
        <span
          className="
            absolute -top-1 -right-1
            min-w-[18px] h-[18px] px-1
            rounded-full bg-error
            text-white text-[11px] font-bold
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
