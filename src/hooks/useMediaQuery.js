import { useEffect, useState } from 'react'

/** Desktop layouts switch on at Tailwind's `lg` breakpoint. */
export const DESKTOP_QUERY = '(min-width: 1024px)'

/** Live boolean for a CSS media query; updates on resize / rotation. */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = e => setMatches(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** True from 1024px up — where pages render their desktop composition. */
export const useIsDesktop = () => useMediaQuery(DESKTOP_QUERY)
