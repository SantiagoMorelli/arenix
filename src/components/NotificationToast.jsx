import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { NOTIF_META, NOTIF_FALLBACK, getNotificationTarget, stripEmoji } from '../services/notificationService'

export default function NotificationToast({ notification, onDismiss }) {
  const navigate = useNavigate()
  const timerRef = useRef(null)

  useEffect(() => {
    if (!notification) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(onDismiss, 3000)
    return () => clearTimeout(timerRef.current)
  }, [notification, onDismiss])

  const visible = !!notification
  const meta = notification
    ? (NOTIF_META[notification.type] ?? NOTIF_FALLBACK)
    : null
  const Icon = meta?.icon

  return (
    <div
      className={`fixed top-4 left-4 right-4 z-[60] md:left-auto md:w-[400px] md:right-6 md:top-6 transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      {notification && (
        <div
          onClick={() => {
            const target = getNotificationTarget(notification)
            onDismiss()
            if (target) navigate(target.path, target.state ? { state: target.state } : undefined)
          }}
          className="bg-surface rounded-[18px] px-3.5 py-3 flex gap-3 items-center shadow-[0_8px_32px_rgba(0,0,0,0.35)] cursor-pointer"
        >
          <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center ${meta.iconBg}`}>
            <Icon size={19} strokeWidth={2} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-bold text-text leading-snug truncate">{stripEmoji(notification.title)}</div>
            <div className="text-[13px] text-dim truncate">{stripEmoji(notification.body)}</div>
          </div>
          <div className="w-2 h-2 rounded-full bg-accent flex-shrink-0" />
        </div>
      )}
    </div>
  )
}
