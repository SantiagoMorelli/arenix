import { useLocation, Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import SplashScreen from './SplashScreen'
import { inviteCodeFromPath, savePendingInvite } from '../lib/pendingInvite'

/**
 * Wraps any route that requires authentication.
 * - session === undefined → still loading (show skeleton)
 * - session === null      → not logged in → redirect to /login?next=<path>
 * - session = object      → render children
 */
export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <SplashScreen message="Signing you in…" />
  }

  if (!session) {
    // An invite link opened while signed out: keep it on the phone so it
    // survives sign up, email confirmation, Google and password reset.
    const invite = inviteCodeFromPath(location.pathname)
    if (invite) savePendingInvite(invite)
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  return children
}
