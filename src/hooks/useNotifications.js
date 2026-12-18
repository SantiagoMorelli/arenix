import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import {
  getMyNotifications,
  markAllRead,
  isNotifAllowed,
} from '../services/notificationService'

/**
 * The signed-in user's notifications: the list (filtered by their
 * preferences) and the unread count, read when the screen opens. There is no
 * live connection: it kept the phone listening all the time and used battery
 * for little. Used by AccountButtons (home) and the header ⋯ menu (AccountMenu).
 */
export default function useNotifications() {
  const { session, profile } = useAuth()
  const isLoggedIn = !!session

  const [notifications, setNotifications] = useState([])
  const [loaded,        setLoaded]        = useState(false)

  useEffect(() => {
    if (!isLoggedIn) return
    getMyNotifications()
      .then(setNotifications)
      .catch(console.error)
      .finally(() => setLoaded(true))
  }, [isLoggedIn])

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
    markAll,
    markOne,
  }
}
