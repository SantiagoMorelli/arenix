import { describe, it, expect, vi } from 'vitest'
import { mergeTournamentLogs, createLogCache } from '../matchLogs'

// Match as normalizeMatch builds it; `log` is undefined when loaded without logs.
const match = (id, log) => ({
  id, team1: 'a', team2: 'b', score1: 21, score2: 15, winner: 'a', played: true,
  log, sets: null, createdAt: '2026-01-01T00:00:00Z',
})

function tournament(id, withLogs) {
  const L = (mid, log) => match(mid, withLogs ? log : undefined)
  return {
    id, name: `T ${id}`, status: 'completed',
    teams: [{ id: 'a', players: ['p1'] }, { id: 'b', players: ['p2'] }],
    groups: [{ id: `${id}-g1`, name: 'A', teamIds: ['a', 'b'], matches: [L(`${id}-m1`, [{ team: 1 }]), L(`${id}-m2`, null)] }],
    knockout: { rounds: [{ id: 'final', name: 'Final', matches: [L(`${id}-m3`, [{ team: 2 }, { team: 1 }])] }] },
    matches: [L(`${id}-m4`, [])],
    _knockoutRoundDbIds: { final: 'r1' },
    _groupDbIds: { [`${id}-g1`]: `${id}-g1` },
  }
}

const logsOf = (id) => new Map([
  [`${id}-m1`, [{ team: 1 }]],
  [`${id}-m3`, [{ team: 2 }, { team: 1 }]],
  [`${id}-m4`, []],
])

const league = (withLogs) => ({
  id: 'L', name: 'League', players: [{ id: 'p1' }, { id: 'p2' }],
  tournaments: [tournament('t1', withLogs), tournament('t2', withLogs)],
  members: [],
})

describe('mergeTournamentLogs', () => {
  it('gives the same tournament as one loaded with logs', () => {
    const merged = mergeTournamentLogs(tournament('t1', false), logsOf('t1'))
    expect(merged).toStrictEqual(tournament('t1', true))
    // same key order too (what JSON exports see)
    expect(JSON.stringify(merged)).toBe(JSON.stringify(tournament('t1', true)))
  })

  it('sets null on matches without a log and leaves the input untouched', () => {
    const lean = tournament('t1', false)
    const merged = mergeTournamentLogs(lean, new Map())
    expect(merged.groups[0].matches.map(m => m.log)).toEqual([null, null])
    expect(lean.groups[0].matches[0].log).toBeUndefined()
  })

  it('keeps a tournament without knockout as it is', () => {
    const lean = { ...tournament('t1', false), knockout: undefined }
    const merged = mergeTournamentLogs(lean, logsOf('t1'))
    expect('knockout' in merged).toBe(true)
    expect(merged.knockout).toBeUndefined()
  })
})

describe('createLogCache', () => {
  const fetcher = () => vi.fn(async (tid) => logsOf(tid))

  it('merges every tournament and matches the league loaded with logs', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    const lean = league(false)
    expect(cache.peekLeague(lean)).toBeNull()
    const full = await cache.loadLeague(lean)
    expect(full).toStrictEqual(league(true))
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(lean.tournaments[0].groups[0].matches[0].log).toBeUndefined()
  })

  it('fetches once per tournament, also for calls at the same time', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    const lean = league(false)
    const [a, b] = await Promise.all([cache.loadLeague(lean), cache.loadLeague(lean)])
    expect(a).toBe(b)
    expect(fetch).toHaveBeenCalledTimes(2)
    // in memory now: peek is synchronous and returns the same object
    expect(cache.peekLeague(lean)).toBe(a)
    await cache.loadLeague(lean)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('only fetches the tournaments asked for', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    const lean = league(false)
    const part = await cache.loadLeague(lean, ['t2'])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('t2')
    expect(part.tournaments[1]).toStrictEqual(tournament('t2', true))
    expect(part.tournaments[0]).toBe(lean.tournaments[0])
    expect(cache.peekLeague(lean)).toBeNull()
    expect(cache.peekLeague(lean, ['t2'])).toBe(part)
    // the whole league later only fetches what is missing
    await cache.loadLeague(lean)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('shares the cache between league and tournament reads', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    const lean = league(false)
    const t = await cache.loadTournament(lean.tournaments[0])
    expect(t).toStrictEqual(tournament('t1', true))
    const full = await cache.loadLeague(lean)
    expect(full.tournaments[0]).toBe(t)
    expect(cache.peekTournament(lean.tournaments[1])).toBe(full.tournaments[1])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('fetches again for a refetched league (new objects)', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    await cache.loadLeague(league(false))
    const again = league(false)
    expect(cache.peekLeague(again)).toBeNull()
    await cache.loadLeague(again)
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('treats a league that already carries its logs as loaded', async () => {
    const fetch = fetcher()
    const cache = createLogCache(fetch)
    const full = await cache.loadLeague(league(false))
    const same = cache.peekLeague(full)
    expect(same).toStrictEqual(full)
    expect(cache.peekTournament(full.tournaments[0])).toBe(full.tournaments[0])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('retries after a failed fetch', async () => {
    let fail = true
    const fetch = vi.fn(async (tid) => {
      if (fail) throw new Error('offline')
      return logsOf(tid)
    })
    const cache = createLogCache(fetch)
    const lean = league(false)
    await expect(cache.loadLeague(lean)).rejects.toThrow('offline')
    expect(cache.peekLeague(lean)).toBeNull()
    fail = false
    await expect(cache.loadLeague(lean)).resolves.toStrictEqual(league(true))
  })

  it('handles a league with no tournaments', async () => {
    const cache = createLogCache(fetcher())
    const empty = { id: 'E', players: [], tournaments: [] }
    expect(cache.peekLeague(empty)).toStrictEqual(empty)
    await expect(cache.loadLeague(empty)).resolves.toStrictEqual(empty)
  })
})
