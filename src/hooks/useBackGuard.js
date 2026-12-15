import { useEffect, useRef } from 'react'

/**
 * useBackGuard — catch the browser "back" (Chrome's arrow, Android's back
 * gesture/button, iOS swipe) while a live match is on screen, so a referee
 * who presses it by mistake gets asked first instead of leaving the match.
 *
 * How it works (the app uses <BrowserRouter>, so react-router's useBlocker
 * is not available):
 *   1. On activate we push one extra history entry for the same URL, marked
 *      with `arenixGuard: true`. We spread the current state so react-router's
 *      `idx`/`key` stay identical and it sees the same location.
 *   2. Back pops that entry. The URL doesn't change, so react-router keeps the
 *      page mounted; our popstate listener re-pushes the guard and calls
 *      onBack() so the page can show its "Leave the match?" sheet.
 *   3. If the page navigates away normally (Save result, cancel…), the guard
 *      entry stays behind the new page. A module-level listener skips it the
 *      next time the user goes back to it, so one back press = one page.
 *
 * Chrome ignores entries added without a user gesture when going back. The
 * scoreboard is only reached after taps (Start match / Resume / QR import),
 * and every scoring tap counts as interaction, so the guard entry is honoured.
 *
 * @param {boolean} active   guard only while true
 * @param {() => void} onBack called when the user presses back
 * @returns {{ release: () => void }} call release() right before an
 *   intentional exit so the guard stops intercepting.
 */

const GUARD_KEY = 'arenixGuard'
let activeGuards = 0
let skipListenerInstalled = false

const isGuardEntry = () => {
  try { return !!window.history.state?.[GUARD_KEY] } catch { return false }
}

const pushGuard = () => {
  try {
    const state = window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {}
    window.history.pushState({ ...state, [GUARD_KEY]: true }, '')
  } catch { /* history unavailable — ignore */ }
}

function installSkipListener() {
  if (skipListenerInstalled || typeof window === 'undefined') return
  skipListenerInstalled = true
  window.addEventListener('popstate', () => {
    // Landed on a leftover guard entry with no live match guarding it:
    // skip over it so the user doesn't have to press back twice.
    if (activeGuards === 0 && isGuardEntry()) window.history.back()
  })
}

export function useBackGuard(active, onBack) {
  const onBackRef = useRef(onBack)
  const releasedRef = useRef(false)

  useEffect(() => { onBackRef.current = onBack })

  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined
    installSkipListener()
    releasedRef.current = false
    activeGuards += 1

    // Avoid stacking a second guard (e.g. StrictMode remount, or resuming
    // on an entry that already is a guard).
    if (!isGuardEntry()) pushGuard()

    const handlePop = () => {
      if (releasedRef.current) return
      if (isGuardEntry()) return // e.g. forward back onto the guard
      pushGuard()
      onBackRef.current?.()
    }

    window.addEventListener('popstate', handlePop)
    return () => {
      window.removeEventListener('popstate', handlePop)
      activeGuards = Math.max(0, activeGuards - 1)
    }
  }, [active])

  return {
    release: () => { releasedRef.current = true },
  }
}
