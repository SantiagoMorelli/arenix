/**
 * LeaguePublicView — resolves an invite code to a league id,
 * then redirects to /league/:id for the full read-only view.
 *
 * Route: /league/view/:code  (public — no ProtectedRoute)
 *
 * Behaviour:
 *  - Public league  → redirect to /league/:id (LeagueDetail handles guest mode)
 *  - Private league → redirect to /login?next=/league/view/:code
 *  - Not found      → friendly error screen
 */
import { useEffect, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { getLeagueIdByInviteCode } from '../services/inviteService'
import { useAuth } from '../contexts/AuthContext'
import SplashScreen from '../components/SplashScreen'
import { BigButton } from '../components/mixto/MixtoParts'

export default function LeaguePublicView() {
  const { code }    = useParams()
  const navigate    = useNavigate()
  const location    = useLocation()
  const { session, loading: authLoading } = useAuth()

  // If there's no code at all, show error immediately (no effect needed)
  const [error, setError] = useState(() => code ? null : 'This link has no league in it.')
  // True when the lookup failed (no signal), so the error offers a retry.
  const [canRetry, setCanRetry] = useState(false)

  useEffect(() => {
    if (error) return            // already in error state — nothing to do
    if (authLoading) return      // wait for auth to settle before deciding

    let cancelled = false

    async function resolve() {
      let result
      try {
        result = await getLeagueIdByInviteCode(code)
      } catch (err) {
        console.error('League link lookup failed:', err)
        if (!cancelled) {
          setCanRetry(true)
          setError("Couldn't open this link. Check your connection and try again.")
        }
        return
      }

      if (cancelled) return

      if (!result) {
        setError('This link is invalid or the league no longer exists.')
        return
      }

      const { id, visibility } = result

      if (visibility !== 'public' && !session) {
        // Private league — guest must log in first; after login land back here
        navigate(`/login?next=${encodeURIComponent(location.pathname)}`, { replace: true })
        return
      }

      // Public league (or user is authenticated) → go straight to league detail
      navigate(`/league/${id}`, { replace: true })
    }

    resolve()
    return () => { cancelled = true }
  }, [code, authLoading, session, navigate, location.pathname, error])

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-bg text-text flex flex-col justify-center px-6">
        <div className="w-full max-w-[420px] mx-auto">
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-error mb-1">League link</div>
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{canRetry ? "Couldn't open it" : 'Link not found'}</h1>
          <p className="m-0 mt-2 text-[15px] text-dim leading-relaxed">{error}</p>
          {canRetry ? (
            <div className="mt-8 flex flex-col gap-2">
              <BigButton onClick={() => { setCanRetry(false); setError(null) }}>Try again</BigButton>
              <BigButton variant="soft" onClick={() => navigate('/')}>Go home</BigButton>
            </div>
          ) : (
            <BigButton className="mt-8" onClick={() => navigate('/')}>
              Go home
            </BigButton>
          )}
        </div>
      </div>
    )
  }

  // Loading / resolving
  return (
    <SplashScreen message="Opening league…" />
  )
}
