import { useCallback, useEffect, useRef } from 'react'
import { savePartialMatchLog } from '../services/tournamentService'

/** Wait this long after the last change before backing the log up. */
const BACKUP_DELAY_MS = 3000
/** After a failed backup (no signal), try again this often until it goes up. */
const RETRY_MS = 10000

const signature = (log) => (log || []).map(e => e?.id).join(',')

/**
 * useMatchLogBackup — keeps the point log of a league match safe on the server
 * while it is being scored, so the match can be resumed on another phone from
 * Matches ("Resume match" / "Resume here").
 *
 * Backs the log up to `matches.log` a few seconds after each change, when the
 * app goes to the background, and when the page asks (flush, e.g. on leaving
 * the match). With no signal the backup fails quietly and is tried again every
 * RETRY_MS and as soon as the phone is back online, so points scored while the
 * signal was gone go up once it returns.
 *
 * Backups carry this phone's id (deviceId). Once another phone took the match
 * over with "Resume here", the server refuses this phone's backups and
 * `onMoved(scorerName)` is called once; this phone stops backing up.
 *
 * @param {{ matchId: string, log: object[], active: boolean, deviceId?: string, onMoved?: (name: string|null) => void }} opts
 *   active — true while a game is running on this screen (not finished)
 */
export function useMatchLogBackup({ matchId, log, active, deviceId = null, onMoved = null }) {
  const moved = useRef(false)
  const onMovedRef = useRef(onMoved)
  useEffect(() => { onMovedRef.current = onMoved }, [onMoved])

  const logRef = useRef(log)
  useEffect(() => { logRef.current = log }, [log])
  const activeRef = useRef(active)
  useEffect(() => { activeRef.current = active }, [active])

  const lastSavedSig = useRef(signature([]))
  const timer = useRef(null)
  const retryTimer = useRef(null)
  const inFlight = useRef(null)
  const again = useRef(false)
  const alive = useRef(true)
  const runRef = useRef(null) // runBackup, for the retry timer

  /** Back the current log up once. Returns false when it didn't go up. */
  const backupOnce = useCallback(async () => {
    try {
      if (moved.current) return true
      const sig = signature(logRef.current)
      if (sig === lastSavedSig.current) return true
      const res = await savePartialMatchLog(matchId, logRef.current || [], deviceId)
      if (res?.moved) {
        moved.current = true
        onMovedRef.current?.(res.scorerName ?? null)
        return true
      }
      lastSavedSig.current = sig
      return true
    } catch (err) {
      // Offline or a hiccup: tried again shortly, when the phone is back
      // online, on the next change or when the app goes to the background.
      console.warn('Point log backup failed:', err?.message || err)
      return false
    }
  }, [matchId, deviceId])

  // One backup at a time; a request that comes in meanwhile runs right after.
  const runBackup = useCallback(() => {
    if (!matchId) return Promise.resolve()
    if (inFlight.current) { again.current = true; return inFlight.current }
    inFlight.current = (async () => {
      let ok = true
      do {
        again.current = false
        ok = await backupOnce()
      } while (again.current)
      inFlight.current = null
      clearTimeout(retryTimer.current)
      if (!ok && activeRef.current && alive.current) retryTimer.current = setTimeout(() => runRef.current?.(), RETRY_MS)
    })()
    return inFlight.current
  }, [matchId, backupOnce])
  useEffect(() => { runRef.current = runBackup }, [runBackup])

  /** Back up now (leaving the match, app going to the background). */
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    return runBackup()
  }, [runBackup])

  // ── Back up a few seconds after each change ───────────────────────────────
  useEffect(() => {
    if (!active || !matchId) return
    if (signature(log) === lastSavedSig.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(runBackup, BACKUP_DELAY_MS)
    return () => clearTimeout(timer.current)
  }, [log, active, matchId, runBackup])

  // ── Back up when the app goes to the background (battery about to die,
  //    phone locked, switched app) and when the signal comes back ──────────
  useEffect(() => {
    if (!active || !matchId) return
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    window.addEventListener('online', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('online', flush)
    }
  }, [active, matchId, flush])

  // No retries once this screen is gone (a last flush on leaving still runs once).
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; clearTimeout(retryTimer.current) }
  }, [])

  return { flush }
}
