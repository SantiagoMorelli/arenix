import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { formatRelativeTime, markRead, getNotificationTarget, stripEmoji } from '../services/notificationService'
import useFocusTrap from '../hooks/useFocusTrap'
import { MarcadorEmpty } from './Marcador'
import { Skeleton } from './ScreenSkeleton'
import { notificationKicker } from './home/homeUtils'

const KICKER_COLOR = { dim: 'text-dim', success: 'text-success', free: 'text-free' }

/**
 * Notifications in the Marcador style: Bebas title, then the unread ones
 * under "New" and the rest under "Earlier". Each row says what it is in a
 * word (Result, Live, New member…) and when, then the title and up to two
 * lines of text. Unread rows are bold with an orange dot. Tap opens what
 * the notification is about straight away (it is marked read on the way).
 */
export default function NotificationPanel({ isOpen, onClose, notifications = [], loading = false, onMarkAllRead, onRead }) {
  const navigate      = useNavigate()
  const panelRef      = useRef(null)
  // "Mark all read" button is the preferred initial focus; falls back to the
  // panel itself (tabIndex={-1}) when there are no unread notifications.
  const markAllBtnRef = useRef(null)

  const fresh   = notifications.filter(n => !n.read)
  const earlier = notifications.filter(n => n.read)
  const unread  = fresh.length

  useFocusTrap(panelRef, {
    active: isOpen,
    onEscape: onClose,
    initialFocusRef: unread > 0 ? markAllBtnRef : panelRef,
  })

  if (!isOpen) return null

  function handleTap(notif) {
    if (!notif.read) {
      // Don't make the player wait on the network to open it.
      markRead(notif.id).catch(err => console.error('markRead failed:', err))
      onRead?.(notif.id)
    }
    const target = getNotificationTarget(notif)
    onClose()
    if (target) navigate(target.path, target.state ? { state: target.state } : undefined)
  }

  function handleRowKeyDown(e, notif) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleTap(notif)
    }
  }

  function renderGroup(label, items) {
    if (!items.length) return null
    return (
      <section className="mb-4 last:mb-0">
        <div className="px-1 mb-2 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</div>
        <div className="bg-surface rounded-[18px] px-4">
          {items.map((n, i) => {
            const kind = notificationKicker(n.type)
            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                onClick={() => handleTap(n)}
                onKeyDown={(e) => handleRowKeyDown(e, n)}
                className={`flex items-center gap-3 py-3 min-h-12 cursor-pointer active:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                  i < items.length - 1 ? 'border-b border-line' : ''
                }`}
              >
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase truncate">
                    <span className={KICKER_COLOR[kind.tone] || 'text-dim'}>{kind.label}</span>
                    <span className="text-dim"> · {formatRelativeTime(n.created_at)}</span>
                  </span>
                  <span className={`text-[16px] leading-snug break-words ${n.read ? 'font-medium text-text' : 'font-bold text-text'}`}>
                    {stripEmoji(n.title)}
                  </span>
                  {n.body && <span className="text-[14px] text-dim leading-snug line-clamp-2">{stripEmoji(n.body)}</span>}
                </div>
                {!n.read && (
                  <span className="w-2.5 h-2.5 rounded-full bg-accent shrink-0">
                    <span className="sr-only">Unread</span>
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  let body
  if (loading && notifications.length === 0) {
    body = (
      <div className="bg-surface rounded-[18px] px-4" role="status" aria-label="Loading notifications">
        {[0, 1, 2].map(i => (
          <div key={i} className={`py-3 ${i < 2 ? 'border-b border-line' : ''}`}>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-52 mt-2" />
            <Skeleton className="h-3 w-40 mt-2" />
          </div>
        ))}
      </div>
    )
  } else if (notifications.length === 0) {
    body = <MarcadorEmpty title="Nothing yet" text="Match results and league news will show up here." />
  } else {
    body = (
      <>
        {renderGroup('New', fresh)}
        {renderGroup('Earlier', earlier)}
      </>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col md:items-end md:pt-[68px] md:pr-6">

      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        tabIndex={-1}
        className="relative z-10 bg-bg rounded-b-[24px] max-h-[85%] flex flex-col shadow-[0_12px_40px_rgba(0,0,0,0.3)] outline-none pt-[env(safe-area-inset-top)] pb-4 md:w-[420px] md:max-h-[min(640px,80dvh)] md:rounded-[20px] md:pt-0 md:pb-3"
      >

        {/* Header */}
        <div className="flex items-center gap-1 pl-5 pr-3 pt-3 pb-2">
          <h2 className="m-0 flex-1 min-w-0 font-display font-normal text-[30px] leading-none text-text pt-1">Notifications</h2>
          {unread > 0 && (
            <button
              ref={markAllBtnRef}
              onClick={onMarkAllRead}
              className="h-11 px-2 text-[14px] font-semibold text-accent cursor-pointer bg-transparent border-0"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 flex items-center justify-center bg-transparent border-0 cursor-pointer shrink-0"
          >
            <span className="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-dim">
              <X size={18} />
            </span>
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 px-4 pt-1 pb-1">
          {body}
        </div>

      </div>
    </div>
  )
}
