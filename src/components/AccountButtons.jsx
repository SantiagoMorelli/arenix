/**
 * AccountButtons — the signed-in user's notifications bell (with unread
 * badge, panel and live toast) and their avatar linking to /profile.
 * Used in the top bar of the home screen; the league and tournament
 * headers fold the same things into their ⋯ menu (AccountMenu).
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import useNotifications from '../hooks/useNotifications'
import NotificationPanel from './NotificationPanel'
import NotificationToast from './NotificationToast'
import { UserAvatar } from './home/HomeParts'

export default function AccountButtons() {
  const navigate = useNavigate()
  const [showNotifs, setShowNotifs] = useState(false)
  const {
    isLoggedIn, profile, notifications: visibleNotifs, unread: unreadCount,
    loaded: notifsLoaded, toast: toastNotif, clearToast, markAll: handleMarkAllRead, markOne: handleRead,
  } = useNotifications()

  if (!isLoggedIn) return null

  return (
    <>
      <NotificationToast notification={toastNotif} onDismiss={clearToast} />
      <NotificationPanel
        isOpen={showNotifs}
        onClose={() => setShowNotifs(false)}
        notifications={visibleNotifs}
        loading={!notifsLoaded}
        onMarkAllRead={handleMarkAllRead}
        onRead={handleRead}
      />
      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowNotifs(v => !v)}
          className="relative w-11 h-11 flex items-center justify-center rounded-full bg-surface text-text border-0 cursor-pointer active:opacity-70"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        >
          <Bell size={19} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] flex items-center justify-center rounded-full bg-accent text-on-accent font-display text-[15px] px-1 leading-none pt-px">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
        <button onClick={() => navigate('/profile')} className="bg-transparent border-0 p-0 cursor-pointer active:opacity-70" aria-label="Profile">
          <UserAvatar name={profile?.full_name} userId={profile?.id} size={44} />
        </button>
      </div>
    </>
  )
}
