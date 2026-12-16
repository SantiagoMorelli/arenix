import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { formatRelativeTime, markRead, getNotificationTarget, stripEmoji } from '../services/notificationService'
import useFocusTrap from '../hooks/useFocusTrap'
import { MarcadorEmpty } from './Marcador'
import { notificationKicker } from './home/homeUtils'

const KICKER_COLOR = { dim: 'text-dim', success: 'text-success', free: 'text-free' }

/**
 * Notifications in the Marcador style: Bebas title with the unread count,
 * one list where each row says what it is in a word (Result, Live, New
 * member…) and when, then the title and one line. Unread rows are bold with
 * an orange dot. Tap opens what the notification is about.
 */
export default function NotificationPanel({ isOpen, onClose, notifications = [], onMarkAllRead, onRead }) {
  const navigate      = useNavigate()
  const panelRef      = useRef(null)
  // "Mark all read" button is the preferred initial focus; falls back to the
  // panel itself (tabIndex={-1}) when there are no unread notifications.
  const markAllBtnRef = useRef(null)

  const unread = notifications.filter(n => !n.read).length

  useFocusTrap(panelRef, {
    active: isOpen,
    onEscape: onClose,
    initialFocusRef: unread > 0 ? markAllBtnRef : panelRef,
  })

  if (!isOpen) return null

  async function handleTap(notif) {
    if (!notif.read) {
      await markRead(notif.id)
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
        className="relative z-10 bg-bg rounded-b-[24px] max-h-[85%] flex flex-col shadow-[0_12px_40px_rgba(0,0,0,0.3)] outline-none pt-[env(safe-area-inset-top)] md:w-[420px] md:max-h-[min(640px,80dvh)] md:rounded-[20px] md:pt-0 md:pb-3"
      >

        {/* Header */}
        <div className="flex items-center gap-2 px-5 pt-4 pb-3">
          <div className="flex-1 min-w-0">
            <h2 className="m-0 font-display font-normal text-[30px] leading-none text-text">Notifications</h2>
            {unread > 0 && (
              <div className="mt-1 text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">{unread} unread</div>
            )}
          </div>
          {unread > 0 && (
            <button
              ref={markAllBtnRef}
              onClick={onMarkAllRead}
              className="h-10 px-1 text-[14px] font-semibold text-accent cursor-pointer bg-transparent border-0"
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-surface flex items-center justify-center border-0 cursor-pointer text-dim shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 px-4 pb-1">
          {notifications.length === 0 ? (
            <MarcadorEmpty title="Nothing yet" text="Match results and league news will show up here." />
          ) : (
            <div className="bg-surface rounded-[18px] px-4">
              {notifications.map((n, i) => {
                const kind = notificationKicker(n.type)
                return (
                  <div
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleTap(n)}
                    onKeyDown={(e) => handleRowKeyDown(e, n)}
                    className={`flex items-center gap-3 py-3 cursor-pointer active:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                      i < notifications.length - 1 ? 'border-b border-line' : ''
                    }`}
                  >
                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase truncate">
                        <span className={KICKER_COLOR[kind.tone] || 'text-dim'}>{kind.label}</span>
                        <span className="text-dim"> · {formatRelativeTime(n.created_at)}</span>
                      </span>
                      <span className={`text-[16px] leading-snug ${n.read ? 'font-medium text-text' : 'font-bold text-text'}`}>
                        {stripEmoji(n.title)}
                      </span>
                      {n.body && <span className="text-[14px] text-dim truncate">{stripEmoji(n.body)}</span>}
                    </div>
                    {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-accent shrink-0" aria-label="Unread" />}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-3 md:hidden">
          <div className="w-10 h-1 bg-dim/30 rounded-full" />
        </div>

      </div>
    </div>
  )
}
