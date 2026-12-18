import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  leagueCacheKey, peekLeague, loadLeague, subscribeLeague, dropLeague,
  noteDatabaseWrite, _resetLeagueCache, FRESH_MS,
} from '../leagueCache'

let store
beforeEach(() => {
  store = {}
  globalThis.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v) },
    removeItem: k => { delete store[k] },
  }
  _resetLeagueCache()
  vi.useRealTimers()
})

const league = (id, extra = {}) => ({
  id,
  name: `League ${id}`,
  players: [],
  tournaments: [],
  members: [{ userId: 'u1', permissions: new Set(['score_match']) }],
  ...extra,
})

describe('leagueCache', () => {
  it('has nothing before the first load', () => {
    expect(peekLeague(leagueCacheKey('u1', 'L1'))).toBeNull()
  })

  it('keeps a fresh copy after a load, shared as the same object', async () => {
    const key = leagueCacheKey('u1', 'L1')
    const data = await loadLeague(key, async () => league('L1'))
    const peek = peekLeague(key)
    expect(peek.fresh).toBe(true)
    expect(peek.data).toBe(data)
  })

  it('is no longer fresh after a write to the database', async () => {
    const key = leagueCacheKey('u1', 'L1')
    await loadLeague(key, async () => league('L1'))
    noteDatabaseWrite()
    expect(peekLeague(key).fresh).toBe(false)
  })

  it('is no longer fresh after FRESH_MS', async () => {
    vi.useFakeTimers()
    const key = leagueCacheKey('u1', 'L1')
    await loadLeague(key, async () => league('L1'))
    vi.advanceTimersByTime(FRESH_MS + 1)
    expect(peekLeague(key).fresh).toBe(false)
  })

  it('joins a request under way instead of starting another', async () => {
    const key = leagueCacheKey('u1', 'L1')
    const fetcher = vi.fn(async () => league('L1'))
    await Promise.all([loadLeague(key, fetcher), loadLeague(key, fetcher)])
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('starts a new request when a write happened during the one under way', async () => {
    const key = leagueCacheKey('u1', 'L1')
    let release
    const first = loadLeague(key, () => new Promise(r => { release = r }))
    noteDatabaseWrite()
    const fetcher = vi.fn(async () => league('L1', { name: 'after save' }))
    const second = loadLeague(key, fetcher)
    release(league('L1', { name: 'before save' }))
    await Promise.all([first, second])
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(peekLeague(key).data.name).toBe('after save')
  })

  it('tells subscribers about a new copy', async () => {
    const key = leagueCacheKey('u1', 'L1')
    const seen = []
    const stop = subscribeLeague(key, d => seen.push(d.name))
    await loadLeague(key, async () => league('L1'))
    stop()
    await loadLeague(key, async () => league('L1', { name: 'again' }))
    expect(seen).toEqual(['League L1'])
  })

  it('restores the saved copy after a restart, as not fresh, with permissions as a Set', async () => {
    const key = leagueCacheKey('u1', 'L1')
    await loadLeague(key, async () => league('L1'))
    _resetLeagueCache() // app restarted: memory gone, phone storage kept
    const peek = peekLeague(key)
    expect(peek.fresh).toBe(false)
    expect(peek.data.name).toBe('League L1')
    expect(peek.data.members[0].permissions).toBeInstanceOf(Set)
    expect(peek.data.members[0].permissions.has('score_match')).toBe(true)
  })

  it('keeps saved copies per user', async () => {
    await loadLeague(leagueCacheKey('u1', 'L1'), async () => league('L1'))
    _resetLeagueCache()
    expect(peekLeague(leagueCacheKey('u2', 'L1'))).toBeNull()
    expect(peekLeague(leagueCacheKey(null, 'L1'))).toBeNull()
  })

  it('saves only the last 3 leagues on the phone', async () => {
    for (const id of ['L1', 'L2', 'L3', 'L4']) {
      await loadLeague(leagueCacheKey('u1', id), async () => league(id))
    }
    _resetLeagueCache()
    expect(peekLeague(leagueCacheKey('u1', 'L1'))).toBeNull()
    expect(peekLeague(leagueCacheKey('u1', 'L4'))).not.toBeNull()
  })

  it('forgets a dropped league', async () => {
    const key = leagueCacheKey('u1', 'L1')
    await loadLeague(key, async () => league('L1'))
    dropLeague(key)
    expect(peekLeague(key)).toBeNull()
  })

  it('keeps the old copy when a load fails', async () => {
    const key = leagueCacheKey('u1', 'L1')
    await loadLeague(key, async () => league('L1'))
    noteDatabaseWrite()
    await expect(loadLeague(key, async () => { throw new Error('offline') })).rejects.toThrow('offline')
    expect(peekLeague(key).data.name).toBe('League L1')
  })
})
