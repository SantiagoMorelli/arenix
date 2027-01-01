/**
 * LeagueLayout — shell for screens nested under /league/:id.
 *
 * Currently LeagueDetail.jsx carries its own 4-tab BottomNav so this layout
 * is a thin Outlet wrapper.  Once league data is wired the nav and any shared
 * league header can be lifted here.
 *
 * It also records the league as the user's "last visited" one (read by
 * useStartupRedirect) — here rather than in LeagueDetail so tournament
 * deep links count too.
 */
import { useEffect } from 'react'
import { Outlet, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { rememberLastLeague } from '../lib/lastLeague'

// leagueId + children: used by the short link /l/<name>, which shows the
// league without a /league/:id route (see LeaguePublicView).
export default function LeagueLayout({ leagueId, children }) {
  const params = useParams()
  const id = leagueId ?? params.id
  const { session } = useAuth()

  useEffect(() => {
    if (session?.user?.id && id) rememberLastLeague(session.user.id, id)
  }, [session, id])

  return (
    <div className="bg-bg min-h-screen text-text">
      {children ?? <Outlet />}
    </div>
  )
}
