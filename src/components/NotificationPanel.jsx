import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { NOTIF_META, NOTIF_FALLBACK, formatRelativeTime, markRead, getNotificationTarget, stripEmoji } from '../services/notificationService'
import useFocusTrap from '../hooks/useFocusTrap'

export default function NotificationPanel({ isOpen, onClose, notifications = [], onMarkAllRead, onRead }) {
  const navigate      = useNavigate()
  const panelRef      = useRef(null)
  // "Mark all read" button is the preferred initial focus; falls back to the
  // panel itself (tabIndex={-1}) when there are no unread notifications.
  const markAllBtnRef = useRef(null)

  useFocusTrap(panelRef, {
    active: isOpen,
    onEscape: onClose,
    initialFocusRef: notifications.some(n => !n.read) ? markAllBtnRef : panelRef,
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
        <div className="flex justify-between items-center px-5 pt-4 pb-3">
          <span className="text-[22px] font-bold text-text">Notifications</span>
          {notifications.some(n => !n.read) && (
            <button
              ref={markAllBtnRef}
              onClick={onMarkAllRead}
              className="h-10 px-1 text-[14px] font-semibold text-accent cursor-pointer bg-transparent border-0"
            >
              Mark all read
            </button>
          )}
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 px-3 flex flex-col gap-1">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
              <div className="w-14 h-14 rounded-full bg-surface flex items-center justify-center text-dim">
                <Bell size={26} strokeWidth={1.75} />
              </div>
              <div className="text-[16px] font-bold text-text">No notifications yet</div>
              <div className="text-[14px] text-dim max-w-[240px]">Match results and league news will show up here.</div>
            </div>
          ) : (
            notifications.map(n => {
              const meta = NOTIF_META[n.type] ?? NOTIF_FALLBACK
              const Icon = meta.icon
              return (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleTap(n)}
                  onKeyDown={(e) => handleRowKeyDown(e, n)}
                  className={`flex gap-3 px-3 py-3 rounded-[16px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${!n.read ? 'bg-accent/10' : 'bg-surface'}`}
                >
                  <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center ${meta.iconBg}`}>
                    <Icon size={19} strokeWidth={2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-1.5">
                      <span className={`text-[15px] text-text leading-snug ${!n.read ? 'font-bold' : 'font-medium'}`}>
                        {stripEmoji(n.title)}
                      </span>
                      {!n.read && (
                        <div className="w-2 h-2 rounded-full bg-accent flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <div className="text-[14px] text-dim mt-0.5 truncate">{stripEmoji(n.body)}</div>
                    <div className="text-[12px] text-dim mt-1">{formatRelativeTime(n.created_at)}</div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Drag handle */}
        <div className="flex justify-center pt-2 pb-3">
          <div className="w-10 h-1 bg-dim/30 rounded-full" />
        </div>

      </div>
    </div>
  )
}
