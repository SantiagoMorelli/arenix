import { useCallback, useEffect, useRef } from 'react'
import { savePartialMatchLog, fetchMatchLog } from '../services/tournamentService'
import { priorFromRemote, mergeHandoffLog } from '../lib/handoffLog'

/** localStorage key for the QR hand-off state of the phone that took over. */
export const HANDOFF_KEY = 'bv_live_handoff'

/** Wait this long after the last change before backing the log up. */
const BACKUP_DELAY_MS = 3000
/** How long the final save waits for the server log before using its copy. */
const FINAL_FETCH_TIMEOUT_MS = 6000

const readHandoff = () => {
  try { return JSON.parse(localStorage.getItem(HANDOFF_KEY)) } catch { return null }
}
const writeHandoff = (h) => {
  // eslint-disable-next-line no-empty
  try { localStorage.setItem(HANDOFF_KEY, JSON.stringify(h)) } catch {}
}
export const clearHandoff = () => {
  // eslint-disable-next-line no-empty
  try { localStorage.removeItem(HANDOFF_KEY) } catch {}
}

const signature = (log) => (log || []).map(e => e?.id).join(',')

const withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
])

/**
 * useMatchLogBackup — keeps the point log of a league match safe on the server
 * while it is being scored, and joins the parts when the match moves to
 * another phone with the QR hand-off.
 *
 * Original scorer: backs its own log up to `matches.log` a few seconds after
 * each change, when the hand-off QR opens and when the app goes to the
 * background.
 *
 * Phone that took over by QR ("importer"): its local log starts empty, so
 * everything on the server it didn't write is the earlier part of the match.
 * It remembers every entry id it has ever created (undone ones too), backs up
 * "earlier part + own log", and the final save does the same with a fresh read
 * of the server, so the earlier part is never lost or counted twice.
 *
 * Resume on another phone: backups carry this phone's id (deviceId). Once
 * another phone took the match over with "Resume here", the server refuses
 * this phone's backups and `onMoved(scorerName)` is called once; this phone
 * stops backing up.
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

  const lastSavedSig = useRef(signature([]))
  const timer = useRef(null)
  const inFlight = useRef(null)
  const again = useRef(false)

  const handoffFor = useCallback(() => {
    const h = readHandoff()
    return h && h.matchId === matchId ? h : null
  }, [matchId])

  // ── Importer: remember every entry id this phone has created ───────────────
  useEffect(() => {
    const h = handoffFor()
    if (!h || !Array.isArray(log) || !log.length) return
    const own = new Set(h.ownIds || [])
    let changed = false
    for (const e of log) {
      if (e?.id && !own.has(e.id)) { own.add(e.id); changed = true }
    }
    if (changed) writeHandoff({ ...h, ownIds: [...own] })
  }, [log, handoffFor])

  /**
   * Read the server log and keep the earlier part. Returns null when the read
   * fails, so callers never mistake "offline" for "no earlier points".
   */
  const fetchPrior = useCallback(async (timeoutMs) => {
    const h = handoffFor()
    if (!h) return []
    try {
      const req = fetchMatchLog(matchId)
      const remote = await (timeoutMs ? withTimeout(req, timeoutMs) : req)
      // Re-read: ownIds may have grown while the request was out.
      const cur = handoffFor() || h
      const prior = priorFromRemote(Array.isArray(remote) ? remote : [], cur.ownIds)
      writeHandoff({ ...cur, priorLog: prior })
      return prior
    } catch {
      return null
    }
  }, [matchId, handoffFor])

  /** The log to back up right now, or null when it isn't safe to write. */
  const logToBackup = useCallback(async () => {
    const local = logRef.current || []
    if (!handoffFor()) return local
    // An importer only writes when it has just read the server: writing its
    // own log without the earlier part would wipe that part out.
    const prior = await fetchPrior()
    if (prior === null) return null
    return mergeHandoffLog(prior, local)
  }, [handoffFor, fetchPrior])

  const backupOnce = useCallback(async () => {
    try {
      if (moved.current) return
      const sig = signature(logRef.current)
      if (sig === lastSavedSig.current && !handoffFor()) return
      const toSave = await logToBackup()
      if (toSave === null) return
      const res = await savePartialMatchLog(matchId, toSave, deviceId)
      if (res?.moved) {
        moved.current = true
        onMovedRef.current?.(res.scorerName ?? null)
        return
      }
      lastSavedSig.current = sig
    } catch (err) {
      // Offline or a hiccup: the next change or the app going to the
      // background tries again.
      console.warn('Point log backup failed:', err?.message || err)
    }
  }, [matchId, handoffFor, logToBackup, deviceId])

  // One backup at a time; a request that comes in meanwhile runs right after.
  const runBackup = useCallback(() => {
    if (!matchId) return Promise.resolve()
    if (inFlight.current) { again.current = true; return inFlight.current }
    inFlight.current = (async () => {
      do {
        again.current = false
        await backupOnce()
      } while (again.current)
      inFlight.current = null
    })()
    return inFlight.current
  }, [matchId, backupOnce])

  /** Back up now (QR opened, Done tapped, app going to the background). */
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    return runBackup()
  }, [runBackup])

  // ── Back up a few seconds after each change ───────────────────────────────
  useEffect(() => {
    if (!active || !matchId) return
    if (signature(log) === lastSavedSig.current && !handoffFor()) return
    clearTimeout(timer.current)
    timer.current = setTimeout(runBackup, BACKUP_DELAY_MS)
    return () => clearTimeout(timer.current)
  }, [log, active, matchId, runBackup, handoffFor])

  // ── Back up when the app goes to the background (battery about to die,
  //    phone locked, switched app) ───────────────────────────────────────────
  useEffect(() => {
    if (!active || !matchId) return
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
    }
  }, [active, matchId, flush])

  /** This phone just took the match over by QR: start the hand-off state. */
  const startImport = useCallback(() => {
    if (!matchId) return
    writeHandoff({ matchId, ownIds: [], priorLog: [] })
    lastSavedSig.current = signature([])
    // Read the earlier part now as a fallback copy for an offline final save.
    fetchPrior()
  }, [matchId, fetchPrior])

  /**
   * The full log to save with the result. An importer reads the server once
   * more (the old phone may have finished its upload after the scan) and falls
   * back to its last good copy when it can't.
   */
  const finalLog = useCallback(async (localLog) => {
    const h = handoffFor()
    if (!h) return localLog
    let prior = await fetchPrior(FINAL_FETCH_TIMEOUT_MS)
    if (prior === null) prior = handoffFor()?.priorLog || h.priorLog || []
    return mergeHandoffLog(prior, localLog)
  }, [handoffFor, fetchPrior])

  return { flush, startImport, finalLog, clear: clearHandoff }
}
