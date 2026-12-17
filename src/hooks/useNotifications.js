import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import {
  getMyNotifications,
  markAllRead,
  subscribeToNotifications,
  isNotifAllowed,
} from '../services/notificationService'

/**
 * The signed-in user's notifications: the list (filtered by their
 * preferences), the unread count, live updates and the newest one for the
 * toast. Used by AccountButtons (home) and the header ⋯ menu (AccountMenu).
 */
export default function useNotifications() {
  const { session, profile } = useAuth()
  const isLoggedIn = !!session

  const [notifications, setNotifications] = useState([])
  const [loaded,        setLoaded]        = useState(false)
  const [toast,         setToast]         = useState(null)

  useEffect(() => {
    if (!isLoggedIn) return
    getMyNotifications()
      .then(setNotifications)
      .catch(console.error)
      .finally(() => setLoaded(true))
  }, [isLoggedIn])

  useEffect(() => {
    if (!profile?.id) return
    const unsubscribe = subscribeToNotifications(profile.id, newNotif => {
      setNotifications(prev => [newNotif, ...prev])
      if (isNotifAllowed(newNotif.type, profile?.notification_prefs)) {
        setToast(newNotif)
      }
    })
    return () => unsubscribe?.()
  }, [profile?.id, profile?.notification_prefs])

  const visible = notifications.filter(n => isNotifAllowed(n.type, profile?.notification_prefs))
  const unread  = visible.filter(n => !n.read).length

  async function markAll() {
    await markAllRead()
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  function markOne(id) {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }

  return {
    isLoggedIn,
    profile,
    notifications: visible,
    unread,
    loaded,
    toast,
    clearToast: () => setToast(null),
    markAll,
    markOne,
  }
}
