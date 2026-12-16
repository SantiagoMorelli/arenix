/**
 * useMediaQuery — true while the CSS media query matches; re-renders on change.
 *
 * Only for layout decisions that need a different component tree on large
 * screens (e.g. two columns instead of tabs). Pure styling should use
 * Tailwind's md:/lg:/xl: variants instead, so phones never run this.
 */
import { useEffect, useState } from 'react'

function getMatch(query) {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(query).matches
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => getMatch(query))

  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** Laptop / desktop width (Tailwind `lg`, 1024px and up). */
export const DESKTOP_QUERY = '(min-width: 1024px)'

export function useIsDesktop() {
  return useMediaQuery(DESKTOP_QUERY)
}
