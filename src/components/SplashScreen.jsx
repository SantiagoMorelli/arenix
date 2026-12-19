/**
 * SplashScreen — full-screen branded loading screen.
 *
 * Shown while the app opens (route chunk loading, auth check, startup
 * redirect). index.html renders the same markup before any JS runs, so the
 * first paint, the React fallbacks and the app-open redirect all look like
 * one continuous screen. Styles live in index.html (`.splash*`) because they
 * must work before index.css has loaded.
 *
 * The ball rises from behind the net tape and sets again, like the Sandnet
 * logo. Its phase is tied to the page clock (negative animation-delay), so
 * when one splash unmounts and the next mounts the ball keeps its rhythm
 * instead of jumping back to the start.
 *
 * Props:
 *   message  string — short status line under the logo (default "Loading…")
 */
import { useId, useState } from 'react'
import { ballSeams, seamWidth } from '../lib/ballMark'
import { loopDelay, SUNSET_MS, SPIN_MS } from '../lib/splashTiming'

function pageClock() {
  return typeof performance !== 'undefined' ? performance.now() : 0
}

export default function SplashScreen({ message = 'Loading…' }) {
  // Read the clock once, at mount.
  const [sinceOpen] = useState(pageClock)
  const maskId = `sp-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const delay = { animationDelay: loopDelay(sinceOpen, SUNSET_MS) }
  const spinDelay = { animationDelay: loopDelay(sinceOpen, SPIN_MS) }
  // The status line fades in 0.8s after the page opened, not after this
  // mount, so it doesn't blink when one splash replaces another.
  const msgDelay = { animationDelay: `${Math.round(800 - sinceOpen)}ms` }

  return (
    <div className="splash" role="status" aria-live="polite" aria-label={message}>
      <div className="splash__mark" aria-hidden="true">
        <div className="splash__glow" style={delay} />
        <div className="splash__sky">
          <div className="splash__ball" style={delay}>
            <svg viewBox="0 0 32 32" fill="none" className="splash__ballspin" style={spinDelay}>
              <mask id={maskId}>
                <rect width="32" height="32" fill="#fff" />
                <g stroke="#000" strokeWidth={seamWidth(10)} strokeLinecap="round" fill="none">
                  {ballSeams(16, 16, 10).map((d) => <path key={d} d={d} />)}
                </g>
              </mask>
              <circle cx="16" cy="16" r="10" mask={`url(#${maskId})`} />
            </svg>
          </div>
        </div>
        <div className="splash__net" />
        <div className="splash__glint splash__glint--1" style={delay} />
        <div className="splash__glint splash__glint--2" style={delay} />
        <div className="splash__glint splash__glint--3" style={delay} />
      </div>
      <div className="splash__word">SANDNET</div>
      <div className="splash__tag">Beach volley, scored live</div>
      <div className="splash__msg" style={msgDelay}>{message}</div>
    </div>
  )
}
