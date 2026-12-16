/**
 * AccountButtons — the signed-in user's notifications bell (with unread
 * badge, panel and live toast) and their avatar linking to /profile.
 * Used in the top bar of the home screen and the league screen, so the
 * bell is reachable wherever the app opens.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import {
  getMyNotifications,
  markAllRead,
  subscribeToNotifications,
  isNotifAllowed,
} from '../services/notificationService'
import NotificationPanel from './NotificationPanel'
import NotificationToast from './NotificationToast'
import { UserAvatar } from './home/HomeParts'

export default function AccountButtons() {
  const navigate = useNavigate()
  const { session, profile } = useAuth()
  const isLoggedIn = !!session

  const [showNotifs,    setShowNotifs]    = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notifsLoaded,  setNotifsLoaded]  = useState(false)
  const [toastNotif,    setToastNotif]    = useState(null)

  useEffect(() => {
    if (!isLoggedIn) return
    getMyNotifications()
      .then(setNotifications)
      .catch(console.error)
      .finally(() => setNotifsLoaded(true))
  }, [isLoggedIn])

  useEffect(() => {
    if (!profile?.id) return
    const unsubscribe = subscribeToNotifications(profile.id, newNotif => {
      setNotifications(prev => [newNotif, ...prev])
      if (isNotifAllowed(newNotif.type, profile?.notification_prefs)) {
        setToastNotif(newNotif)
      }
    })
    return () => unsubscribe?.()
  }, [profile?.id, profile?.notification_prefs])

  if (!isLoggedIn) return null

  const visibleNotifs = notifications.filter(n => isNotifAllowed(n.type, profile?.notification_prefs))
  const unreadCount   = visibleNotifs.filter(n => !n.read).length

  async function handleMarkAllRead() {
    await markAllRead()
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  function handleRead(id) {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }

  return (
    <>
      <NotificationToast notification={toastNotif} onDismiss={() => setToastNotif(null)} />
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
