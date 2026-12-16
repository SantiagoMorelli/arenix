import { describe, it, expect } from 'vitest'
import {
  priorFromRemote, mergeHandoffLog, missingPoints, recoveryMerge, findRecoverableMatches,
} from '../handoffLog'

const pt = (id, team = 1) => ({ id, team, msg: `point ${id}` })
const sep = (id) => ({ id, msg: 'SET ENDED' })
const ids = (log) => log.map(e => e.id)

describe('priorFromRemote', () => {
  it('keeps every server entry the importer did not create', () => {
    const remote = [pt('a1'), pt('a2'), pt('b1')]
    expect(ids(priorFromRemote(remote, ['b1']))).toEqual(['a1', 'a2'])
  })

  it('drops points the importer created and later undid', () => {
    // b2 was backed up, then undone locally: it is in ownIds, not in the local log.
    const remote = [pt('a1'), pt('b1'), pt('b2')]
    expect(ids(priorFromRemote(remote, ['b1', 'b2']))).toEqual(['a1'])
  })

  it('returns [] for a missing server log', () => {
    expect(priorFromRemote(null, [])).toEqual([])
  })
})

describe('mergeHandoffLog', () => {
  it('puts the earlier part first, then the local log', () => {
    expect(ids(mergeHandoffLog([pt('a1'), pt('a2')], [pt('b1')]))).toEqual(['a1', 'a2', 'b1'])
  })

  it('never counts an entry twice', () => {
    expect(ids(mergeHandoffLog([pt('a1'), pt('b1')], [pt('b1'), pt('b2')]))).toEqual(['a1', 'b1', 'b2'])
  })

  it('handles a hand-off before any point', () => {
    expect(ids(mergeHandoffLog([], [pt('b1')]))).toEqual(['b1'])
  })

  it('chains: a third phone gets both earlier parts', () => {
    // Phone B backed up A + B; phone C took over from B.
    const remoteAfterB = mergeHandoffLog([pt('a1')], [pt('b1')])
    const prior = priorFromRemote(remoteAfterB, [])
    expect(ids(mergeHandoffLog(prior, [pt('c1')]))).toEqual(['a1', 'b1', 'c1'])
  })
})

describe('missingPoints', () => {
  it('counts only scoring entries the server log lacks', () => {
    const saved = [pt('a1'), pt('a2'), sep('s1')]
    expect(ids(missingPoints(saved, [pt('b1')]))).toEqual(['a1', 'a2'])
    expect(missingPoints(saved, [pt('a1'), pt('a2'), pt('b1')])).toEqual([])
  })
})

describe('recoveryMerge', () => {
  it('puts the phone’s points before the rest of the match', () => {
    const merged = recoveryMerge([pt('a1'), pt('a2')], [pt('b1'), pt('b2')])
    expect(ids(merged)).toEqual(['a1', 'a2', 'b1', 'b2'])
  })

  it('fills in only what the partial backup missed', () => {
    const merged = recoveryMerge([pt('a1'), pt('a2'), pt('a3')], [pt('a1'), pt('b1')])
    expect(ids(merged)).toEqual(['a1', 'a2', 'a3', 'b1'])
  })
})

describe('findRecoverableMatches', () => {
  const snap = { gameStarted: true, team1Id: 't1', team2Id: 't2', log: [pt('a1'), pt('a2')] }

  it('finds a played match by team pair for an old snapshot', () => {
    const matches = [
      { id: 'm1', team1: 't1', team2: 't2', played: true, log: [pt('b1')] },
      { id: 'm2', team1: 't3', team2: 't4', played: true, log: [] },
    ]
    const r = findRecoverableMatches(snap, matches)
    expect(r.map(x => x.match.id)).toEqual(['m1'])
    expect(r[0].missing.length).toBe(2)
  })

  it('uses the saved matchId when there is one', () => {
    const matches = [
      { id: 'm1', team1: 't1', team2: 't2', played: true, log: [] },
      { id: 'm9', team1: 't1', team2: 't2', played: true, log: [] },
    ]
    expect(findRecoverableMatches({ ...snap, matchId: 'm9' }, matches).map(x => x.match.id)).toEqual(['m9'])
  })

  it('ignores a match still being played', () => {
    const matches = [{ id: 'm1', team1: 't1', team2: 't2', played: false, log: [] }]
    expect(findRecoverableMatches(snap, matches)).toEqual([])
  })

  it('ignores a match that already has every point', () => {
    const matches = [{ id: 'm1', team1: 't1', team2: 't2', played: true, log: [pt('a1'), pt('a2')] }]
    expect(findRecoverableMatches(snap, matches)).toEqual([])
  })

  it('ignores an empty or unstarted snapshot', () => {
    const matches = [{ id: 'm1', team1: 't1', team2: 't2', played: true, log: [] }]
    expect(findRecoverableMatches(null, matches)).toEqual([])
    expect(findRecoverableMatches({ ...snap, gameStarted: false }, matches)).toEqual([])
    expect(findRecoverableMatches({ ...snap, log: [] }, matches)).toEqual([])
  })
})
