/**
 * leagueCache — the full league (as getLeagueById builds it) shared by every
 * screen, in memory and on the phone.
 *
 * Before, each screen (league, tournament, match, player) fetched the whole
 * league again when it opened. Now a screen shows the copy it already has at
 * once and refreshes it behind the scenes only when it may be out of date:
 *
 *   - a copy fetched less than FRESH_MS ago in this session, with no write to
 *     the database since, is used as is (no request);
 *   - any other copy (older, from the phone after a restart, or fetched before
 *     a save) is shown straight away and refreshed in the background.
 *
 * Every write the app sends to the database bumps a counter (see
 * noteDatabaseWrite, called from lib/supabase.js), so a copy fetched before a
 * save is never taken as fresh.
 *
 * On the phone the copy is kept per user (another account on a shared browser
 * never sees it) and only for the last MAX_SAVED leagues.
 */

const VERSION = 1
export const FRESH_MS = 30_000
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000 // older than two weeks: not shown
const MAX_SAVED = 3
const STORAGE_PREFIX = 'arenix.league.'
const INDEX_KEY = 'arenix.league.index'

let writeCount = 0
const memory = new Map()      // key → { data, at, writes }
const inflight = new Map()    // key → { promise, writes }
const listeners = new Map()   // key → Set<fn>

/** Called for every request that changes data in the database. */
export function noteDatabaseWrite() {
  writeCount += 1
}

export function leagueCacheKey(userId, leagueId) {
  return `${userId || 'guest'}:${leagueId}`
}

// ── On the phone ────────────────────────────────────────────────────────────

function storage() {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

// members[].permissions is a Set, which JSON can't hold.
function toStored(league) {
  return {
    ...league,
    members: (league.members || []).map(m => ({ ...m, permissions: [...(m.permissions || [])] })),
  }
}

function fromStored(league) {
  return {
    ...league,
    members: (league.members || []).map(m => ({ ...m, permissions: new Set(m.permissions || []) })),
  }
}

function readSaved(key) {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(STORAGE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.v !== VERSION || !parsed.data) return null
    if (Date.now() - (parsed.at || 0) > MAX_AGE_MS) return null
    return { data: fromStored(parsed.data), at: parsed.at }
  } catch {
    return null
  }
}

function save(key, data, at) {
  const store = storage()
  if (!store) return
  try {
    let index = []
    try { index = JSON.parse(store.getItem(INDEX_KEY) || '[]') } catch { index = [] }
    if (!Array.isArray(index)) index = []
    index = [key, ...index.filter(k => k !== key)]
    for (const old of index.slice(MAX_SAVED)) store.removeItem(STORAGE_PREFIX + old)
    index = index.slice(0, MAX_SAVED)
    store.setItem(STORAGE_PREFIX + key, JSON.stringify({ v: VERSION, at, data: toStored(data) }))
    store.setItem(INDEX_KEY, JSON.stringify(index))
  } catch { /* storage full or unavailable: the league is just fetched next time */ }
}

function unsave(key) {
  const store = storage()
  if (!store) return
  try { store.removeItem(STORAGE_PREFIX + key) } catch { /* ignore */ }
}

// ── Reading ─────────────────────────────────────────────────────────────────

/**
 * The copy on hand for this key, or null.
 * @returns {{ data: object, fresh: boolean } | null}
 */
export function peekLeague(key) {
  if (!key) return null
  const entry = memory.get(key)
  if (entry) {
    const fresh = entry.writes === writeCount && Date.now() - entry.at < FRESH_MS
    return { data: entry.data, fresh }
  }
  const saved = readSaved(key)
  if (!saved) return null
  // Keep it in memory (as not fresh) so every screen shares the same object.
  memory.set(key, { data: saved.data, at: saved.at, writes: -1 })
  return { data: saved.data, fresh: false }
}

/** Run fn(data) every time this league gets a new copy. Returns unsubscribe. */
export function subscribeLeague(key, fn) {
  if (!key) return () => {}
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(fn)
  return () => listeners.get(key)?.delete(fn)
}

/**
 * Fetch the league with fetcher() and share the result. Requests that start
 * while one with no write in between is under way wait for that one instead.
 */
export function loadLeague(key, fetcher) {
  const running = inflight.get(key)
  if (running && running.writes === writeCount) return running.promise

  const writes = writeCount
  const startedAt = Date.now()
  const promise = (async () => {
    try {
      const data = await fetcher()
      const current = memory.get(key)
      // A request started after a later write, or later with no write in
      // between, may already have stored a newer copy: keep that one.
      const newer = current && (current.writes > writes || (current.writes === writes && current.at > startedAt))
      if (!newer) {
        memory.set(key, { data, at: startedAt, writes })
        save(key, data, startedAt)
        for (const fn of listeners.get(key) || []) fn(data)
      }
      return memory.get(key).data
    } finally {
      if (inflight.get(key)?.promise === promise) inflight.delete(key)
    }
  })()
  inflight.set(key, { promise, writes })
  return promise
}

/** Forget a league (deleted, or no longer visible). */
export function dropLeague(key) {
  memory.delete(key)
  unsave(key)
}

/** For tests. */
export function _resetLeagueCache() {
  writeCount = 0
  memory.clear()
  inflight.clear()
  listeners.clear()
}
