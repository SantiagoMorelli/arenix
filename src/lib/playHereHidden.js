/**
 * "Do you play here?" hidden on this device, per league.
 *
 * A spectator who taps the card's X doesn't see it again for that league on
 * this phone. It stays on the phone only (localStorage); another league, or
 * another phone, still shows it. The newest leagues are kept, up to MAX.
 */
const KEY = 'sandnet.playHereHidden'
export const PLAY_HERE_HIDDEN_MAX = 200

function store(storage) {
  if (storage) return storage
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

function read(s) {
  try {
    const list = JSON.parse(s.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function isPlayHereHidden(leagueId, { storage } = {}) {
  const s = store(storage)
  if (!s || !leagueId) return false
  return read(s).includes(leagueId)
}

export function hidePlayHere(leagueId, { storage } = {}) {
  const s = store(storage)
  if (!s || !leagueId) return
  const list = read(s).filter(id => id !== leagueId)
  list.push(leagueId)
  try { s.setItem(KEY, JSON.stringify(list.slice(-PLAY_HERE_HIDDEN_MAX))) } catch { /* storage full or blocked */ }
}
