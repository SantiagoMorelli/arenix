import { useEffect } from 'react'

/**
 * useDarkScreen — shows the app in its dark theme while the component is
 * mounted, then puts back what the user had.
 *
 * Used on the referee's live match flow (setup, scoreboard, set break,
 * finished screen): it stays on at full brightness for
 * whole matches, and a dark screen uses much less battery on OLED phones.
 * Only the class on <html> changes (sheets and the status bar follow it);
 * the user's saved light/dark choice in Settings is left alone.
 */
export function useDarkScreen() {
  useEffect(() => {
    const root = document.documentElement
    if (root.classList.contains('dark')) return
    root.classList.add('dark')
    return () => root.classList.remove('dark')
  }, [])
}
