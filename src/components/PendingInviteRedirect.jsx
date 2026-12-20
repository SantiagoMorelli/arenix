import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getPendingInvite } from '../lib/pendingInvite'

/**
 * Takes someone back to the league invite they opened before signing in,
 * however they signed in: password, new account (after the confirmation
 * email), Google, or a password reset. Renders nothing.
 *
 * It only acts once they're signed in and away from the auth screens, and
 * JoinLeague clears the invite as soon as it shows, so it fires once.
 */
const AUTH_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password']

export default function PendingInviteRedirect() {
  const { session } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!session) return
    if (AUTH_PATHS.includes(pathname) || pathname.startsWith('/join/')) return
    const code = getPendingInvite()
    if (code) navigate(`/join/${encodeURIComponent(code)}`, { replace: true })
  }, [session, pathname, navigate])

  return null
}
