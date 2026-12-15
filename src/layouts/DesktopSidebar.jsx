/**
 * DesktopSidebar — persistent navigation for wide screens (≥1024px).
 *
 * On phones the app is navigated screen by screen (back buttons, in-page
 * tabs). On a desktop that wastes the width and hides where you are, so from
 * the `lg` breakpoint a fixed left rail shows the app's main destinations and
 * the user's leagues. It renders nothing below `lg`, and nothing on focused
 * flows (auth, live scoring) where extra chrome would only distract.
 *
 * While visible it sets `html.has-sidebar`, which index.css uses to move the
 * page frame to the right of the rail.
 */
import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Home, Zap, WifiOff, User, Settings, LogIn } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { getMyLeagues } from '../services/leagueService'
import { BrandMark } from '../components/ui-new'

const DESKTOP_QUERY = '(min-width: 1024px)'

// Routes that stay full-focus on desktop: no rail.
const HIDDEN_PATTERNS = [
  /^\/login/, /^\/signup/, /\/match(\/|$)/, /^\/free-play\/join/,
  /^\/free-play\/[^/]+\/join/, /^\/debug-storage/, /^\/chart-test/,
]

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY)
    const onChange = e => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

function initialsOf(name) {
  return (name || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
}

function NavItem({ to, icon, label, end = false, tone = 'accent' }) {
  const activeCls = tone === 'free' ? 'bg-free/10 text-free' : 'bg-accent/10 text-accent'
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `
        flex items-center gap-3 h-10 px-3 rounded-[10px] text-[13px] font-semibold no-underline
        transition-colors
        ${isActive ? activeCls : 'text-dim hover:text-text hover:bg-alt'}
      `}
    >
      {icon}
      <span className="truncate">{label}</span>
    </NavLink>
  )
}

export default function DesktopSidebar() {
  const isDesktop = useIsDesktop()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { session, profile } = useAuth()
  const [leagues, setLeagues] = useState([])

  const hiddenRoute = HIDDEN_PATTERNS.some(re => re.test(pathname))
  const visible = isDesktop && !hiddenRoute
  const userId = session?.user?.id

  // Tell the CSS frame to make room for the rail.
  useEffect(() => {
    document.documentElement.classList.toggle('has-sidebar', visible)
    return () => document.documentElement.classList.remove('has-sidebar')
  }, [visible])

  // Leagues are only fetched when the rail is actually on screen.
  useEffect(() => {
    if (!visible || !userId) return
    let cancelled = false
    getMyLeagues()
      .then(list => { if (!cancelled) setLeagues(list || []) })
      .catch(() => { if (!cancelled) setLeagues([]) })
    return () => { cancelled = true }
  }, [visible, userId])

  if (!visible) return null

  const displayName = profile?.nickname || profile?.full_name || 'Player'
  const shownLeagues = userId ? leagues : []

  return (
    <aside
      aria-label="Main navigation"
      className="fixed inset-y-0 left-0 z-40 w-[248px] flex flex-col bg-surface border-r border-line"
    >
      {/* Brand */}
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2.5 px-5 h-[64px] shrink-0 bg-transparent border-0 text-left"
        aria-label="Arenix home"
      >
        <BrandMark size={28} />
        <span className="font-display text-[24px] leading-none tracking-[1.5px] text-text">ARENIX</span>
      </button>

      <nav className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 flex flex-col gap-6">
        {/* Main destinations */}
        <div className="flex flex-col gap-0.5">
          <NavItem to="/" end icon={<Home size={18} />} label="Home" />
          {userId && <NavItem to="/free-play" icon={<Zap size={18} />} label="Free Play" tone="free" />}
          <NavItem to="/local" icon={<WifiOff size={18} />} label="Offline tournaments" />
        </div>

        {/* Leagues */}
        {userId && (
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between px-3 mb-1">
              <span className="text-[11px] font-bold text-dim">My leagues</span>
            </div>
            {shownLeagues.length === 0 && (
              <div className="px-3 py-2 text-[12px] text-dim leading-snug">
                You're not in a league yet. Join one with an invite link.
              </div>
            )}
            {shownLeagues.map(l => (
              <NavLink
                key={l.id}
                to={`/league/${l.id}`}
                className={({ isActive }) => {
                  const inside = isActive || pathname.startsWith(`/league/${l.id}/`)
                  return `flex items-center gap-3 h-11 px-3 rounded-[10px] no-underline transition-colors ${
                    inside ? 'bg-accent/10 text-accent' : 'text-text hover:bg-alt'
                  }`
                }}
              >
                <span className="w-7 h-7 rounded-[8px] bg-alt text-[11px] font-bold text-dim flex items-center justify-center shrink-0">
                  {initialsOf(l.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold truncate">{l.name}</span>
                  {l.location && <span className="block text-[11px] text-dim truncate">{l.location}</span>}
                </span>
              </NavLink>
            ))}
          </div>
        )}
      </nav>

      {/* Account */}
      <div className="shrink-0 border-t border-line p-3">
        {userId ? (
          <div className="flex items-center gap-1">
            <NavLink
              to="/profile"
              className={({ isActive }) => `flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-[10px] no-underline transition-colors ${
                isActive ? 'bg-accent/10' : 'hover:bg-alt'
              }`}
            >
              <span className="w-9 h-9 rounded-[11px] bg-accent/15 text-accent text-[13px] font-bold flex items-center justify-center shrink-0">
                {initialsOf(profile?.full_name || displayName)}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-text truncate">{displayName}</span>
                <span className="flex items-center gap-1 text-[11px] text-dim"><User size={11} /> Profile</span>
              </span>
            </NavLink>
            <NavLink
              to="/settings"
              aria-label="Settings"
              className={({ isActive }) => `w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 transition-colors ${
                isActive ? 'bg-accent/10 text-accent' : 'text-dim hover:text-text hover:bg-alt'
              }`}
            >
              <Settings size={18} />
            </NavLink>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              onClick={() => navigate('/signup')}
              className="h-10 rounded-[10px] bg-accent text-white text-[13px] font-bold border-0 hover:bg-accent/90 transition-colors"
            >
              Create account
            </button>
            <button
              onClick={() => navigate(`/login?next=${encodeURIComponent(pathname)}`)}
              className="h-10 rounded-[10px] bg-transparent border border-line text-text text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-alt transition-colors"
            >
              <LogIn size={16} /> Log in
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}
