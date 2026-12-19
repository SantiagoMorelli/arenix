/**
 * useLeague — a league + all nested data, shared by every screen.
 *
 * Usage:
 *   const { league, loading, error, refetch } = useLeague(leagueId)
 *   const { league } = useLeague(leagueId, { refreshOnReturn: false })
 *
 * The league comes from lib/leagueCache: a screen that opens shows the copy
 * already on hand at once (from another screen, or saved on the phone) and
 * refreshes it behind the scenes only when it may be out of date. So going
 * league → tournament → match → back no longer waits for the whole league
 * each time.
 *
 * `loading` is only true while there is nothing to show yet. A refetch (after
 * a save, or when the person comes back to the app) keeps showing the current
 * data and swaps it in when the new copy arrives, so the screen doesn't flash
 * back to its skeleton. refetch() always fetches.
 *
 * refreshOnReturn (default true): refetch quietly when the app becomes visible
 * again after at least RETURN_REFRESH_MS, so a phone left open on the league
 * or a tournament shows the latest scores.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { getLeagueById } from '../services/leagueService'
import { useAuth } from '../contexts/AuthContext'
import {
  leagueCacheKey, peekLeague, loadLeague, subscribeLeague, dropLeague, noteDatabaseWrite,
} from '../lib/leagueCache'

const RETURN_REFRESH_MS = 30_000

/**
 * Fetch the league again after a write that finished after the screens last
 * fetched it, and hand the new copy to every screen showing it. Used when a
 * write may still be in flight while the next screen loads (leaving a match
 * drops its claim while the tournament page is already fetching).
 */
export function refreshLeagueNow(userId, leagueId) {
  if (!leagueId) return Promise.resolve()
  noteDatabaseWrite() // the copy in flight, if any, was read before this write
  const key = leagueCacheKey(userId, leagueId)
  return loadLeague(key, () => getLeagueById(leagueId)).catch(() => { /* next refresh catches up */ })
}

// The league is gone, or this person can no longer see it.
const isNotFound = err => err?.code === 'PGRST116' || err?.code === 'LEAGUE_NOT_FOUND'

function initialState(key) {
  const cached = key ? peekLeague(key) : null
  return {
    key,
    league: cached?.data ?? null,
    loading: !!key && !cached,
    error: null,
  }
}

export function useLeague(leagueId, { refreshOnReturn = true } = {}) {
  const { session } = useAuth()
  const key = leagueId ? leagueCacheKey(session?.user?.id, leagueId) : null

  // State for the key on screen; reset from the cache when the key changes
  // (another league, or another account), without showing the old one.
  const [state, setState] = useState(() => initialState(key))
  let current = state
  if (state.key !== key) {
    current = initialState(key)
    setState(current)
  }

  const lastFetchRef = useRef(0)

  // Every update below only applies while the same key is on screen.
  const fetch = useCallback(async () => {
    if (!key) return
    lastFetchRef.current = Date.now()
    try {
      const data = await loadLeague(key, () => getLeagueById(leagueId))
      setState(s => (s.key === key ? { ...s, league: data, loading: false, error: null } : s))
    } catch (err) {
      if (isNotFound(err)) {
        dropLeague(key)
        setState(s => (s.key === key
          ? { ...s, league: null, loading: false, error: err.message || 'League not found' }
          : s))
        return
      }
      // With a copy on screen (e.g. no signal), keep showing it.
      setState(s => {
        if (s.key !== key) return s
        return s.league
          ? { ...s, loading: false }
          : { ...s, loading: false, error: err.message || 'Failed to load league' }
      })
    }
  }, [key, leagueId])

  // Another screen got a newer copy of this league: show it here too.
  useEffect(() => subscribeLeague(key, data => {
    setState(s => (s.key === key ? { ...s, league: data, loading: false, error: null } : s))
  }), [key])

  // Opening the screen: fetch unless the copy on hand is fresh.
  useEffect(() => {
    if (!key) return
    if (peekLeague(key)?.fresh) return
    fetch()
  }, [key, fetch])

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

  return { league: current.league, loading: current.loading, error: current.error, refetch: fetch }
}
