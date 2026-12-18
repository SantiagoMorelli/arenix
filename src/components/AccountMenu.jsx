import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useNotifications from '../hooks/useNotifications'
import { MarcadorMenu } from './Marcador'
import NotificationPanel from './NotificationPanel'
import NotificationToast from './NotificationToast'

/**
 * The one control on the right of a screen header: a ⋯ menu that holds the
 * screen's own actions plus the user's Notifications (with the unread count;
 * an orange dot on the ⋯ while any are unread) and Profile. It replaces the
 * separate gear, bell and avatar buttons, so every header has the same
 * single action on the right.
 *
 *   items        the screen's own actions (MarcadorMenu items), shown after
 *                Notifications
 *   dangerItems  destructive actions (leave, delete), last, under a line
 *   heading      small label on top of the menu
 *   account      false leaves Notifications and My profile out of this
 *                menu (the tournament menu); new ones still pop up as a toast
 */
export default function AccountMenu({ items = [], dangerItems = [], heading, ariaLabel = 'Menu', account = true, className = '' }) {
  const navigate = useNavigate()
  const [showNotifs, setShowNotifs] = useState(false)
  const n = useNotifications()
  const withAccount = account && n.isLoggedIn
  const unread = withAccount ? n.unread : 0

  const own    = items.filter(it => it && (it === '-' || !it.hidden))
  const danger = dangerItems.filter(it => it && !it.hidden)
  const menu = [
    ...(withAccount ? [{ label: 'Notifications', onClick: () => setShowNotifs(true), badge: n.unread }] : []),
    ...own,
    ...(withAccount ? [{ label: 'My profile', onClick: () => navigate('/profile') }] : []),
    ...(danger.length ? ['-', ...danger] : []),
  ]
  if (!menu.length) return null

  return (
    <>
      {n.isLoggedIn && (
        <>
          <NotificationToast notification={n.toast} onDismiss={n.clearToast} />
          {withAccount && (
            <NotificationPanel
              isOpen={showNotifs}
              onClose={() => setShowNotifs(false)}
              notifications={n.notifications}
              loading={!n.loaded}
              onMarkAllRead={n.markAll}
              onRead={n.markOne}
            />
          )}
        </>
      )}
      <MarcadorMenu
        ariaLabel={unread > 0 ? `${ariaLabel}, ${unread} unread notifications` : ariaLabel}
        heading={heading}
        items={menu}
        dot={unread > 0}
        className={`-mr-2 ${className}`}
      />
    </>
  )
}
