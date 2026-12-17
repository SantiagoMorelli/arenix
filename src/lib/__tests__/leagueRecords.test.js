import { describe, it, expect } from 'vitest'
import {
  buildPlayerMatchIndex, computeStreaks, computeLeagueRecords, latestEventPlayers, computeLeagueInsights,
} from '../leagueInsights.js'

const P = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, name: id.toUpperCase(), elo: 1000 }))
const m = (id, team1, team2, score1, score2, extra = {}) => ({
  id, team1, team2, score1, score2, played: true, winner: score1 > score2 ? team1 : team2, ...extra,
})

// t1: A&B beat C&D twice (A&B on a 2-win streak). t2: A&B don't come; E&F beat C&D.
const league = {
  id: 'L',
  players: P,
  tournaments: [
    {
      id: 't1', name: 'Cup #1', status: 'completed', teams: [
        { id: 'x', name: 'Team 1', players: ['a', 'b'] },
        { id: 'y', name: 'Team 2', players: ['c', 'd'] },
      ],
      groups: [{ id: 'g', matches: [
        m('m1', 'x', 'y', 21, 5, { createdAt: '2026-01-01T00:00:00Z', log: [{ scoringPlayerId: 'a' }, { scoringPlayerId: 'a' }] }),
        m('m2', 'y', 'x', 20, 22, { createdAt: '2026-01-01T00:10:00Z' }),
      ] }],
    },
    {
      id: 't2', name: 'Cup #2', status: 'completed', teams: [
        { id: 'z', name: 'Team 1', players: ['e', 'f'] },
        { id: 'w', name: 'Team 2', players: ['c', 'd'] },
        { id: 'v', name: 'Team 3', players: ['a', 'b'] },
      ],
      groups: [{ id: 'g2', matches: [
        m('m3', 'z', 'w', 21, 18, { createdAt: '2026-02-01T00:00:00Z' }),
        { id: 'm4', team1: 'v', team2: 'w', played: false },
      ] }],
    },
  ],
}

describe('league records', () => {
  const streaks = computeStreaks(buildPlayerMatchIndex(league))
  const rec = computeLeagueRecords(league, streaks)

  it('names both sides of a record match by players, never the draw number', () => {
    expect(rec.biggestBlowout).toMatchObject({
      matchId: 'm1', winnerLabel: 'A & B', loserLabel: 'C & D', winnerScore: 21, loserScore: 5,
    })
    expect(rec.closestMatch).toMatchObject({
      matchId: 'm2', winnerLabel: 'A & B', loserLabel: 'C & D', winnerScore: 22, loserScore: 20,
    })
  })

  it('gives the best single match its opponent and match id', () => {
    expect(rec.bestSingleMatch).toMatchObject({ matchId: 'm1', playerId: 'a', points: 2, opponentLabel: 'C & D' })
  })
})

describe('latest event and On fire', () => {
  it('takes the players of the latest event with a played match', () => {
    expect([...latestEventPlayers(league)].sort()).toEqual(['c', 'd', 'e', 'f'])
  })

  it('leaves out a streak of players who missed the latest event', () => {
    const fire = computeLeagueInsights(league).highlights.find(h => h.id === 'onFire')
    // A&B hold a 2-win streak from Cup #1 but didn't play Cup #2
    expect(fire).toBeUndefined()
  })
})

describe('highlights are about the latest event', () => {
  const tiles = computeLeagueInsights(league).highlights
  const byId = Object.fromEntries(tiles.map(t => [t.id, t]))

  it('drops the all-time tiles', () => {
    expect(byId.bestWinPct).toBeUndefined()
    expect(byId.pointDiff).toBeUndefined()
    expect(byId.mostTitles).toBeUndefined()
  })

  it('names the best debut of the last completed event', () => {
    expect(byId.bestDebut).toMatchObject({ playerName: 'E & F', primary: '1', unit: 'win', note: 'Cup #2' })
  })
})

describe('last champions while a tournament is live', () => {
  const done = {
    id: 'k1', name: 'Cup #1', status: 'completed',
    teams: [
      { id: 'x', name: 'Team 1', players: ['a', 'b'] },
      { id: 'y', name: 'Team 2', players: ['c', 'd'] },
    ],
    knockout: { rounds: [{ id: 'final', matches: [
      m('f1', 'x', 'y', 21, 15, { createdAt: '2026-01-01T00:00:00Z' }),
    ] }] },
  }
  const base = { id: 'L', players: P, tournaments: [done] }
  const ids = lg => computeLeagueInsights(lg).highlights.map(h => h.id)

  it('shows the last champions when nothing is live', () => {
    expect(ids(base)).toContain('lastChampions')
  })

  it('hides them while a tournament is being played', () => {
    const live = {
      id: 'k2', name: 'Cup #2', status: 'active', phase: 'group',
      teams: [{ id: 'z', name: 'Team 1', players: ['e', 'f'] }, { id: 'w', name: 'Team 2', players: ['c', 'd'] }],
      groups: [{ id: 'g', matches: [{ id: 'q1', team1: 'z', team2: 'w', played: false }] }],
    }
    expect(ids({ ...base, tournaments: [done, live] })).not.toContain('lastChampions')
  })
})
