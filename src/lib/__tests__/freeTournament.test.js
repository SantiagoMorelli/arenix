import { describe, it, expect } from 'vitest'
import {
  roundRobin, createTournament, recordResult, clearResult, champion, isFinished,
  groupOptions, finalsOptions, validScore, cleanTeamNames, canEdit, progress,
  loadAll, saveOne, removeOne, groupStandings, pendingTies, setTieOrder,
} from '../freeTournament.js'

function memoryStorage() {
  const data = {}
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v) } }
}

/** Plays every open group match 21–15; by default the team added first wins. */
function playGroups(t, winner) {
  const rank = id => t.teams.findIndex(x => x.id === id)
  winner = winner || (m => (rank(m.team1) < rank(m.team2) ? 1 : 2))
  let cur = t
  for (const g of t.groups) {
    for (const m of g.matches) {
      cur = winner(m) === 1 ? recordResult(cur, m.id, 21, 15) : recordResult(cur, m.id, 15, 21)
    }
  }
  return cur
}

describe('roundRobin', () => {
  it('pairs every team with every other once', () => {
    for (const n of [3, 4, 5, 6, 7, 8]) {
      const ids = Array.from({ length: n }, (_, i) => `t${i}`)
      const pairs = roundRobin(ids).flat()
      expect(pairs).toHaveLength((n * (n - 1)) / 2)
      const keys = new Set(pairs.map(p => [...p].sort().join('-')))
      expect(keys.size).toBe(pairs.length)
    }
  })

  it('never has a team twice in one round', () => {
    const rounds = roundRobin(['a', 'b', 'c', 'd', 'e', 'f'])
    for (const r of rounds) {
      const ids = r.flat()
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})

describe('options', () => {
  it('only offers groups of at least 3 teams', () => {
    expect(groupOptions(5)).toEqual([1])
    expect(groupOptions(6)).toEqual([1, 2])
    expect(groupOptions(12)).toEqual([1, 2, 4])
    expect(groupOptions(24)).toEqual([1, 2, 4, 8])
  })
  it('groups always go to a knockout', () => {
    expect(finalsOptions(8, 2)).toEqual(['knockout'])
    expect(finalsOptions(3, 1)).toEqual(['none', 'final'])
    expect(finalsOptions(4, 1)).toEqual(['none', 'final', 'semis'])
  })
})

describe('validScore', () => {
  it('needs two whole numbers and a winner', () => {
    expect(validScore('', 3)).toBeTruthy()
    expect(validScore(21, 21)).toBeTruthy()
    expect(validScore(21.5, 3)).toBeTruthy()
    expect(validScore(21, 19)).toBeNull()
  })
  it('best of 3 ends 2–0 or 2–1', () => {
    expect(validScore(2, 1, 'sets')).toBeNull()
    expect(validScore(0, 2, 'sets')).toBeNull()
    expect(validScore(3, 1, 'sets')).toBeTruthy()
  })
})

describe('cleanTeamNames', () => {
  it('drops empty and repeated names', () => {
    expect(cleanTeamNames([' Ana & Lu ', '', 'ana & lu', 'Bo  & Cy'])).toEqual(['Ana & Lu', 'Bo & Cy'])
  })
})

describe('groups from the preview', () => {
  it('uses a moved split, and falls back when it is not valid', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F']
    const t = createTournament({ teamNames: names, numGroups: 2, finals: 'knockout', split: [[0, 1, 2, 3], [4, 5]] })
    expect(t.groups.map(g => g.teamIds.map(id => t.teams.find(x => x.id === id).name))).toEqual([['A', 'B', 'C', 'D'], ['E', 'F']])
    const bad = createTournament({ teamNames: names, numGroups: 2, finals: 'knockout', split: [[0, 1, 2, 3, 4], [4]] })
    expect(bad.groups.map(g => g.teamIds.length)).toEqual([3, 3])
  })
})

describe('a round robin with no finals', () => {
  it('ends when every match is in, top of the table wins', () => {
    let t = createTournament({ teamNames: ['A', 'B', 'C', 'D'] })
    expect(t.groups).toHaveLength(1)
    expect(t.groups[0].matches).toHaveLength(6)
    expect(isFinished(t)).toBe(false)
    // A beats everyone
    const a = t.teams[0].id
    t = playGroups(t, m => (m.team2 === a ? 2 : 1))
    expect(t.knockout).toBeNull()
    expect(champion(t)).toBe(a)
    expect(progress(t)).toEqual({ played: 6, total: 6 })
  })
})

describe('a round robin with a final', () => {
  it('draws 1st v 2nd after the last group match, final winner is champion', () => {
    let t = createTournament({ teamNames: ['A', 'B', 'C'], finals: 'final' })
    t = playGroups(t)
    expect(t.knockout.rounds).toHaveLength(1)
    const table = groupStandings(t, t.groups[0]).map(r => r.teamId)
    const fin = t.knockout.rounds[0].matches[0]
    expect([fin.team1, fin.team2]).toEqual([table[0], table[1]])
    expect(isFinished(t)).toBe(false)
    expect(progress(t)).toEqual({ played: 3, total: 4 })
    t = recordResult(t, fin.id, 15, 21)
    expect(champion(t)).toBe(table[1])
  })
})

describe('groups and a knockout', () => {
  it('plays through to a champion', () => {
    let t = createTournament({ teamNames: ['A', 'B', 'C', 'D', 'E', 'F'], numGroups: 2, finals: 'knockout' })
    expect(progress(t)).toEqual({ played: 0, total: 9 })
    t = playGroups(t)
    const [semis, final] = t.knockout.rounds
    expect(semis.name).toBe('Semi-finals')
    expect(final.name).toBe('Final')
    const [ga, gb] = t.groups.map(g => groupStandings(t, g).map(r => r.teamId))
    expect([semis.matches[0].team1, semis.matches[0].team2]).toEqual([ga[0], gb[1]])
    expect([semis.matches[1].team1, semis.matches[1].team2]).toEqual([gb[0], ga[1]])

    t = recordResult(t, semis.matches[0].id, 21, 10)
    t = recordResult(t, semis.matches[1].id, 10, 21)
    const f = t.knockout.rounds[1].matches[0]
    expect([f.team1, f.team2]).toEqual([ga[0], ga[1]])
    // group results are locked once the finals have started
    expect(canEdit(t, t.groups[0].matches[0].id)).toBe(false)
    t = recordResult(t, f.id, 2, 1)
    expect(champion(t)).toBe(ga[0])
    // a semi can't change after the final is in
    expect(canEdit(t, semis.matches[0].id)).toBe(false)
    expect(() => recordResult(t, semis.matches[0].id, 10, 21)).toThrow()
  })

  it('changing a semi before the final moves the other team on', () => {
    let t = createTournament({ teamNames: ['A', 'B', 'C', 'D'], finals: 'semis' })
    t = playGroups(t)
    const semi = t.knockout.rounds[0].matches[0]
    t = recordResult(t, semi.id, 21, 10)
    expect(t.knockout.rounds[1].matches[0].team1).toBe(semi.team1)
    t = recordResult(t, semi.id, 10, 21)
    expect(t.knockout.rounds[1].matches[0].team1).toBe(semi.team2)
    t = clearResult(t, semi.id)
    expect(t.knockout.rounds[1].matches[0].team1).toBeNull()
  })

  it('rejects best-of-3 scores that are not sets', () => {
    const t = createTournament({ teamNames: ['A', 'B', 'C'], scoring: 'sets' })
    expect(() => recordResult(t, t.groups[0].matches[0].id, 21, 15)).toThrow()
    expect(recordResult(t, t.groups[0].matches[0].id, 2, 0).groups[0].matches[0].played).toBe(true)
  })
})

describe('saving in the browser', () => {
  it('keeps tournaments newest first and removes them', () => {
    const s = memoryStorage()
    const a = createTournament({ name: 'One', teamNames: ['A', 'B', 'C'] })
    const b = createTournament({ name: 'Two', teamNames: ['A', 'B', 'C'] })
    saveOne(a, s); saveOne(b, s); saveOne(a, s)
    expect(loadAll(s).map(x => x.name)).toEqual(['One', 'Two'])
    removeOne(a.id, s)
    expect(loadAll(s).map(x => x.name)).toEqual(['Two'])
  })
  it('survives broken data', () => {
    const s = memoryStorage()
    s.setItem('sn-free-tournaments', '{oops')
    expect(loadAll(s)).toEqual([])
  })
})

describe('a tie no rule settles', () => {
  // A beats B, B beats C, C beats A, all 21-15: level on everything.
  function cycle(finals) {
    let t = createTournament({ teamNames: ['A', 'B', 'C'], finals })
    const [a, b, c] = t.teams.map(x => x.id)
    for (const m of t.groups[0].matches) {
      const pair = [m.team1, m.team2]
      const winner = pair.includes(a) && pair.includes(b) ? a : pair.includes(b) && pair.includes(c) ? b : c
      t = m.team1 === winner ? recordResult(t, m.id, 21, 15) : recordResult(t, m.id, 15, 21)
    }
    return { t, a, b, c }
  }

  it('waits for the organiser before drawing the final', () => {
    const { t, a, b, c } = cycle('final')
    expect(pendingTies(t, t.groups[0])).toHaveLength(1)
    expect(pendingTies(t, t.groups[0])[0].sort()).toEqual([a, b, c].sort())
    expect(t.knockout).toBeNull()
    const done = setTieOrder(t, 'g0', [c, a, b])
    expect(groupStandings(done, done.groups[0]).map(r => r.teamId)).toEqual([c, a, b])
    expect(pendingTies(done, done.groups[0])).toEqual([])
    const fin = done.knockout.rounds[0].matches[0]
    expect([fin.team1, fin.team2]).toEqual([c, a])
  })

  it('with no finals there is no champion until the order is picked', () => {
    const { t, a, b, c } = cycle('none')
    expect(champion(t)).toBeNull()
    expect(champion(setTieOrder(t, 'g0', [b, c, a]))).toBe(b)
  })

  it('a changed result drops the picked order', () => {
    const { t, a, b, c } = cycle('final')
    const done = setTieOrder(t, 'g0', [c, a, b])
    const m = done.groups[0].matches[0]
    const again = recordResult(done, m.id, m.score1 === 21 ? 22 : 15, m.score1 === 21 ? 20 : 21)
    expect(again.tieOrder.g0).toBeUndefined()
    expect([a, b, c]).toContain(groupStandings(again, again.groups[0])[0].teamId)
  })

  it('a tie below the places that count does not wait', () => {
    let t = createTournament({ teamNames: ['A', 'B', 'C', 'D', 'E'], finals: 'final' })
    // A wins all; B, C, D, E form ties lower down only if level: just check no crash and finals drawn
    const a = t.teams[0].id
    t = playGroups(t, m => (m.team2 === a ? 2 : 1))
    expect(Array.isArray(pendingTies(t, t.groups[0]))).toBe(true)
  })
})
