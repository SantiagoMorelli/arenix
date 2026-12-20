/**
 * DesktopSidebar — left navigation on laptops and desktops (1024px and up).
 *
 * Phones and tablets never see it: it renders nothing below `lg`, and it
 * does no fetching there either. While it is shown it puts `has-sidebar` on
 * <html>, which shifts every `.screen` (and the body) right by its width
 * (see index.css). Hidden on sign-in pages and live scoring, which stay
 * full-screen. Marcador type: nav items keep their icons, leagues are
 * listed by avatar and name in Bebas, section labels are kickers.
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Home, Compass, Zap, Settings } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { getMyLeagues } from '../../services/leagueService'
import { FREE_PLAY_ENABLED } from '../../lib/features'
import { BrandLockup, UserAvatar, LeagueAvatar } from '../home/HomeParts'

/** Routes that keep the whole screen (no side navigation). */
function isFullScreenRoute(pathname) {
  return (
    pathname === '/login' ||
    pathname === '/signup' ||
    /\/match(\/|$)/.test(pathname)          // live scoring: tournament, free play
  )
}

function NavItem({ icon, label, active, onClick, tone = 'accent' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center gap-3 h-11 px-3 rounded-[12px] border-0 cursor-pointer text-left text-[15px] font-semibold transition-colors ${
        active ? 'bg-alt text-text' : 'bg-transparent text-dim hover:bg-alt/60 hover:text-text'
      }`}
    >
      <span className={`shrink-0 flex ${active ? (tone === 'free' ? 'text-free' : 'text-accent') : ''}`}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  )
}

export default function DesktopSidebar() {
  const isDesktop = useIsDesktop()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { session, profile } = useAuth()
  const isLoggedIn = !!session
  const [leagues, setLeagues] = useState([])

  const visible = isDesktop && !isFullScreenRoute(pathname)

  // Let the CSS shift the screens right while the sidebar is on.
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('has-sidebar', visible)
    return () => root.classList.remove('has-sidebar')
  }, [visible])

  // My leagues — only fetched on large screens. Refetched when the user
  // opens a league that is not in the list yet (just created or joined).
  const leagueMatch = pathname.match(/^\/league\/([^/]+)/)
  const currentLeagueId = leagueMatch && leagueMatch[1] !== 'view' ? leagueMatch[1] : null
  const missingCurrent = !!currentLeagueId && !leagues.some(l => l.id === currentLeagueId)
  useEffect(() => {
    if (!isDesktop || !isLoggedIn) return undefined
    let cancelled = false
    getMyLeagues()
      .then(list => { if (!cancelled) setLeagues(list) })
      .catch(err => console.error('[DesktopSidebar] leagues', err))
    return () => { cancelled = true }
    // missingCurrent: refresh after joining / creating a league
  }, [isDesktop, isLoggedIn, missingCurrent])

  if (!visible) return null

  const myLeagues = isLoggedIn ? leagues : []

  const firstName = profile?.full_name || 'Profile'

  return (
    <aside
      aria-label="Main navigation"
      className="fixed inset-y-0 left-0 z-30 w-[248px] flex flex-col bg-bg border-r border-line text-text"
    >
      <button
        type="button"
        onClick={() => navigate('/')}
        className="h-[72px] px-5 flex items-center bg-transparent border-0 cursor-pointer shrink-0"
        aria-label="Sandnet home"
      >
        <BrandLockup />
      </button>

      <nav className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 flex flex-col gap-0.5">
        <NavItem icon={<Home size={19} />}    label="Home"         active={pathname === '/'}                     onClick={() => navigate('/')} />
        <NavItem icon={<Compass size={19} />} label="Explore"      active={pathname.startsWith('/explore')}      onClick={() => navigate('/explore')} />
        {isLoggedIn && FREE_PLAY_ENABLED && (
          <NavItem icon={<Zap size={19} />}   label="Free play"    active={pathname.startsWith('/free-play')}    onClick={() => navigate('/free-play')} tone="free" />
        )}

        {myLeagues.length > 0 && (
          <>
            <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim px-3 mt-6 mb-1.5">My leagues</div>
            {myLeagues.map(l => {
              const active = currentLeagueId === l.id
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => navigate(`/league/${l.id}`)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 h-11 px-3 rounded-[12px] border-0 cursor-pointer text-left transition-colors ${
                    active ? 'bg-alt text-accent' : 'bg-transparent text-text hover:bg-alt/60'
                  }`}
                >
                  <LeagueAvatar league={l} size={26} />
                  <span className="font-display text-[22px] leading-none pt-0.5 truncate">{l.name}</span>
                </button>
              )
            })}
          </>
        )}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        {isLoggedIn ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className={`flex-1 min-w-0 flex items-center gap-2.5 h-12 px-2 rounded-[12px] border-0 cursor-pointer text-left transition-colors ${
                pathname === '/profile' ? 'bg-alt' : 'bg-transparent hover:bg-alt/60'
              }`}
            >
              <UserAvatar name={profile?.full_name} userId={profile?.id} photoUrl={profile?.avatar_url} size={32} />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-text truncate">{firstName}</span>
                <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Profile</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              aria-label="Settings"
              className={`w-11 h-11 rounded-[12px] flex items-center justify-center border-0 cursor-pointer transition-colors ${
                pathname === '/settings' ? 'bg-alt text-text' : 'bg-transparent text-dim hover:bg-alt/60 hover:text-text'
              }`}
            >
              <Settings size={19} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigate(`/signup`)}
              className="w-full h-11 rounded-[12px] bg-accent text-on-accent text-[15px] font-semibold border-0 cursor-pointer hover:opacity-90"
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => navigate(`/login?next=${encodeURIComponent(pathname)}`)}
              className="w-full h-11 rounded-[12px] bg-surface text-text text-[15px] font-semibold border-0 cursor-pointer hover:bg-alt"
            >
              Log in
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}
