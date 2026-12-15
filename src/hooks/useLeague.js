/**
 * useLeague — fetches a league + all nested data from Supabase.
 *
 * Usage:
 *   const { league, loading, error, refetch } = useLeague(leagueId)
 *   const { league } = useLeague(leagueId, { refreshOnReturn: false })
 *
 * `loading` is only true for the first load of a league. A refetch (after a
 * save, or when the person comes back to the app) keeps showing the current
 * data and swaps it in when the new copy arrives, so the screen doesn't flash
 * back to its skeleton.
 *
 * refreshOnReturn (default true): refetch quietly when the app becomes visible
 * again after at least RETURN_REFRESH_MS, so a phone left open on the league
 * or a tournament shows the latest scores.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { getLeagueById } from '../services/leagueService'

const RETURN_REFRESH_MS = 30_000

export function useLeague(leagueId, { refreshOnReturn = true } = {}) {
  const [league,  setLeague]  = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  // Which league the data on screen belongs to, and when it was last fetched.
  const loadedIdRef = useRef(null)
  const lastFetchRef = useRef(0)
  // Only the newest request may write state (a slow old one can't overwrite it).
  const requestRef = useRef(0)

  const fetch = useCallback(async () => {
    if (!leagueId) { setLoading(false); return }
    const firstLoad = loadedIdRef.current !== leagueId
    if (firstLoad) setLoading(true)
    setError(null)
    const request = ++requestRef.current
    lastFetchRef.current = Date.now()
    try {
      const data = await getLeagueById(leagueId)
      if (request !== requestRef.current) return
      loadedIdRef.current = leagueId
      setLeague(data)
    } catch (err) {
      if (request !== requestRef.current) return
      setError(err.message || 'Failed to load league')
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }, [leagueId])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the league when the screen opens
  useEffect(() => { fetch() }, [fetch])

  useEffect(() => {
    if (!refreshOnReturn) return undefined
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetchRef.current < RETURN_REFRESH_MS) return
      fetch()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [fetch, refreshOnReturn])

  return { league, loading, error, refetch: fetch }
}
