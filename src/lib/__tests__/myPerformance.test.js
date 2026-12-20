import { describe, it, expect } from 'vitest'
import { myPerformancePlayer } from '../myPerformance'

const teams = [{ id: 't1', players: ['p1', 'p2'] }, { id: 't2', players: ['p3', 'p4'] }]

describe('myPerformancePlayer', () => {
  it('gives the player of a closed tournament they played in', () => {
    expect(myPerformancePlayer({ status: 'completed', teams }, 'p3')).toBe('p3')
  })
  it('is null while the tournament is still open', () => {
    expect(myPerformancePlayer({ status: 'active', teams }, 'p3')).toBeNull()
  })
  it('is null for a player who did not play in it', () => {
    expect(myPerformancePlayer({ status: 'completed', teams }, 'p9')).toBeNull()
  })
  it('is null with no linked player or no tournament', () => {
    expect(myPerformancePlayer({ status: 'completed', teams }, null)).toBeNull()
    expect(myPerformancePlayer(null, 'p1')).toBeNull()
  })
})
