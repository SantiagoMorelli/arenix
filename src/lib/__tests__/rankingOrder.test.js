import { describe, it, expect } from 'vitest'
import { rankingOrder } from '../rankingOrder'
import { calcGroupStandings } from '../tournament'
import { calcFinalStandings } from '../standings'

const m = (team1, team2, score1, score2) => ({ team1, team2, score1, score2, played: true })
const T = ['A', 'B', 'C', 'D'].map(id => ({ id, name: id, players: [] }))
const table = (teamIds, matches, options) => calcGroupStandings({ teamIds, matches }, T, [], options)
const ids = rows => rows.map(r => r.id)

describe('rankingOrder text', () => {
  it('group tables', () => {
    expect(rankingOrder('table')).toEqual(['Wins', 'Head to head (between the tied teams)', '+/-', 'PF', 'Admin tie-break'])
  })
  it('final standings start with how far the team got, only with a knockout', () => {
    expect(rankingOrder('final', { hasKnockout: true })).toEqual(['How far the team got', ...rankingOrder('table')])
    expect(rankingOrder('final')).toEqual(rankingOrder('table'))
  })
  it('free play ends with the team name (no admin tie-break there)', () => {
    expect(rankingOrder('freeplay')).toEqual(['Wins', 'Head to head (between the tied teams)', '+/-', 'PF', 'Team name'])
  })
})

// Each step decides when the steps before it are level, as the text says.
describe('the steps match what the tables do', () => {
  it('1 Wins comes before +/-', () => {
    // A 2 wins (+4), B 1 win (+19)
    const rows = table(['A', 'B', 'C'], [m('A', 'B', 21, 19), m('A', 'C', 21, 19), m('B', 'C', 21, 0)])
    expect(ids(rows)).toEqual(['A', 'B', 'C'])
  })

  it('2 Head to head comes before +/- (two teams level on wins)', () => {
    // B and C on 2 wins, C has the better +/- but B beat C; D beat A
    const rows = table(['A', 'B', 'C', 'D'], [
      m('A', 'B', 21, 0), m('A', 'C', 0, 21), m('A', 'D', 19, 21),
      m('B', 'C', 21, 19), m('B', 'D', 21, 19), m('C', 'D', 21, 0),
    ])
    expect(ids(rows)).toEqual(['B', 'C', 'D', 'A'])
  })

  it('2 Head to head between three tied teams uses their own matches', () => {
    // each won once: +/- in the matches between them is C +19, B -9, D -10
    const rows = table(['B', 'C', 'D'], [m('B', 'C', 21, 19), m('D', 'B', 21, 10), m('C', 'D', 21, 0)])
    expect(ids(rows)).toEqual(['C', 'B', 'D'])
  })

  it('3 +/- then 4 PF when head to head is level', () => {
    // A and B never met: +/- decides (A +11, B +3)
    expect(ids(table(['A', 'B', 'C'], [m('A', 'C', 21, 10), m('B', 'C', 21, 18)])).slice(0, 2)).toEqual(['A', 'B'])
    // same +/- (+3): B scored more
    expect(ids(table(['A', 'B', 'C'], [m('A', 'C', 21, 18), m('B', 'C', 25, 22)])).slice(0, 2)).toEqual(['B', 'A'])
  })

  it('5 Admin tie-break settles an exact tie', () => {
    const rows = table(['A', 'B', 'C'], [m('A', 'C', 21, 18), m('B', 'C', 21, 18)], { tieBreakerMode: 'seed', seedMap: { A: 2, B: 1 } })
    expect(ids(rows).slice(0, 2)).toEqual(['B', 'A'])
  })

  it('Final standings: how far the team got comes before wins', () => {
    const groupMatches = [m('A', 'B', 21, 0), m('A', 'C', 21, 0), m('A', 'D', 21, 0), m('B', 'C', 21, 0), m('B', 'D', 21, 0), m('C', 'D', 21, 0)]
    const final = m('C', 'D', 21, 19)
    // A had the most wins, but C and D played the final
    const rows = calcFinalStandings(T, [...groupMatches, final], [{ id: 'final', matches: [final] }])
    expect(ids(rows)).toEqual(['C', 'D', 'A', 'B'])
  })
})
