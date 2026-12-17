/**
 * homeCache — the last lists the home screen showed, kept on the phone.
 *
 * Home paints from here at once and refreshes from the network behind it, so
 * coming back to Home (or opening it with bad signal) shows the leagues
 * straight away. Only a successful fetch is saved: a failed one never
 * overwrites a good list with an empty one.
 *
 * My leagues are keyed per user so another account on a shared browser never
 * sees them; the public leagues are the same for everyone.
 */
const VERSION = 1
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000 // older than a month: fetch fresh

const myKey = userId => `arenix.home.myLeagues.${userId}`
const PUBLIC_KEY = 'arenix.home.publicLeagues'

function read(key) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.v !== VERSION || !Array.isArray(parsed.data)) return null
    if (Date.now() - (parsed.at || 0) > MAX_AGE_MS) return null
    return parsed.data
  } catch {
    return null
  }
}

function write(key, data) {
  if (!Array.isArray(data)) return
  try {
    localStorage.setItem(key, JSON.stringify({ v: VERSION, at: Date.now(), data }))
  } catch { /* storage full or unavailable: Home just fetches next time */ }
}

export function readMyLeagues(userId) {
  return userId ? read(myKey(userId)) : null
}

export function saveMyLeagues(userId, leagues) {
  if (userId) write(myKey(userId), leagues)
}

export function readPublicLeagues() {
  return read(PUBLIC_KEY)
}

export function savePublicLeagues(leagues) {
  write(PUBLIC_KEY, leagues)
}
