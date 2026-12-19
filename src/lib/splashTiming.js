// Timing of the splash animation (index.html `.splash*` styles and
// SplashScreen.jsx). The ball rises from behind the net and sets again once
// per SUNSET_MS; it turns once every SPIN_MS.

export const SUNSET_MS = 1600
export const SPIN_MS = 3200

/**
 * Negative animation-delay that puts a freshly mounted splash at the same
 * point of the loop as the page clock, so when one splash replaces another
 * the ball keeps its rhythm instead of jumping back to the start.
 */
export function loopDelay(sinceOpenMs, periodMs) {
  const t = Number.isFinite(sinceOpenMs) && sinceOpenMs > 0 ? sinceOpenMs : 0
  return `-${Math.round(t % periodMs)}ms`
}
