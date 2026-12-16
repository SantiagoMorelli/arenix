import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { getNotificationTarget, stripEmoji } from '../services/notificationService'
import { notificationKicker } from './home/homeUtils'

const KICKER_COLOR = { dim: 'text-dim', success: 'text-success', free: 'text-free' }

/**
 * A new notification as a Marcador toast: surface card with a shadow, the
 * kind in a word as the kicker (Result, Live…), the title and one line.
 * Tap opens it; it goes away after 4 seconds (long enough to read both lines).
 */
export default function NotificationToast({ notification, onDismiss }) {
  const navigate = useNavigate()
  const timerRef = useRef(null)

  useEffect(() => {
    if (!notification) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(onDismiss, 4000)
    return () => clearTimeout(timerRef.current)
  }, [notification, onDismiss])

  const visible = !!notification
  const kind = notification ? notificationKicker(notification.type) : null

  return (
    <div
      className={`fixed top-4 left-4 right-4 z-[60] md:left-auto md:w-[400px] md:right-6 md:top-6 transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      {notification && (
        <button
          type="button"
          onClick={() => {
            const target = getNotificationTarget(notification)
            onDismiss()
            if (target) navigate(target.path, target.state ? { state: target.state } : undefined)
          }}
          className="w-full text-left border-0 bg-surface rounded-[18px] px-4 py-3 flex flex-col gap-0.5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] cursor-pointer"
        >
          <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase ${KICKER_COLOR[kind.tone] || 'text-dim'}`}>{kind.label}</span>
          <span className="text-[15px] font-semibold text-text leading-snug truncate">{stripEmoji(notification.title)}</span>
          {notification.body && <span className="text-[13px] text-dim truncate">{stripEmoji(notification.body)}</span>}
        </button>
      )}
    </div>
  )
}
