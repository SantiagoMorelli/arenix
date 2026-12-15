/**
 * SplashScreen — full-screen branded loading screen.
 *
 * Shown while the app opens (route chunk loading, auth check, startup
 * redirect). index.html renders the same markup before any JS runs, so the
 * first paint, the React fallbacks and the app-open redirect all look like
 * one continuous screen. Styles live in index.html (`.splash*`) because they
 * must work before index.css has loaded.
 *
 * The bounce phase is tied to the page clock (negative animation-delay), so
 * when one splash unmounts and the next mounts the ball keeps its rhythm
 * instead of jumping back to the start.
 *
 * Props:
 *   message  string — short status line under the logo (default "Loading…")
 */
import { useState } from 'react'

const BOUNCE_MS = 1000

function pageClock() {
  return typeof performance !== 'undefined' ? performance.now() : 0
}

export default function SplashScreen({ message = 'Loading…' }) {
  // Read the clock once, at mount.
  const [sinceOpen] = useState(pageClock)
  const delay = { animationDelay: `-${Math.round(sinceOpen % BOUNCE_MS)}ms` }
  // The status line fades in 0.8s after the page opened, not after this
  // mount, so it doesn't blink when one splash replaces another.
  const msgDelay = { animationDelay: `${Math.round(800 - sinceOpen)}ms` }

  return (
    <div className="splash" role="status" aria-live="polite" aria-label={message}>
      <div className="splash__mark" aria-hidden="true">
        <div className="splash__ball" style={delay}>
          <svg viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="10" className="splash__ballfill" />
            <g className="splash__ballspin" style={delay}>
              <circle cx="16" cy="16" r="10" fill="none" strokeWidth="1.8" />
              <path d="M6 16 Q 16 5 26 16" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <path d="M6 16 Q 16 27 26 16" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <line x1="16" y1="6" x2="16" y2="26" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <div className="splash__shadow" style={delay} />
      </div>
      <div className="splash__word">ARENIX</div>
      <div className="splash__tag">Beach volley, scored live</div>
      <div className="splash__msg" style={msgDelay}>{message}</div>
    </div>
  )
}
