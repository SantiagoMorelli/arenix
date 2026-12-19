import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { MarcadorMenu } from './Marcador'

/**
 * The one control on the right of a screen header: a ⋯ menu that holds the
 * screen's own actions plus My profile. It replaces the separate gear and
 * avatar buttons, so every header has the same single action on the right.
 *
 *   items        the screen's own actions (MarcadorMenu items)
 *   dangerItems  destructive actions (leave, delete), last, under a line
 *   heading      small label on top of the menu
 *   account      false leaves My profile out of this menu (the tournament
 *                menu)
 */
export default function AccountMenu({ items = [], dangerItems = [], heading, ariaLabel = 'Menu', account = true, className = '' }) {
  const navigate = useNavigate()
  const { session } = useAuth()
  const withAccount = account && !!session

  const own    = items.filter(it => it && (it === '-' || !it.hidden))
  const danger = dangerItems.filter(it => it && !it.hidden)
  const menu = [
    ...own,
    ...(withAccount ? [{ label: 'My profile', onClick: () => navigate('/profile') }] : []),
    ...(danger.length ? ['-', ...danger] : []),
  ]
  if (!menu.length) return null

  return (
    <MarcadorMenu
      ariaLabel={ariaLabel}
      heading={heading}
      items={menu}
      className={`-mr-2 ${className}`}
    />
  )
}
