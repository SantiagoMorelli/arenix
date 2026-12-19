import { describe, it, expect } from 'vitest'
import { savedGameFits, classifySavedGame } from '../savedGame'

const A = { id: 'A', team1: 't1', team2: 't2', played: false }
const B = { id: 'B', team1: 't3', team2: 't4', played: false }
const C = { id: 'C', team1: 't5', team2: 't6', played: true }
const matches = [A, B, C]
const saveOfA = { matchId: 'A', team1Id: 't1', team2Id: 't2' }

describe('savedGameFits', () => {
  it('needs the same id and the same teams', () => {
    expect(savedGameFits(saveOfA, A)).toBe(true)
    expect(savedGameFits({ ...saveOfA, team1Id: 't2', team2Id: 't1' }, A)).toBe(true)
    expect(savedGameFits(saveOfA, B)).toBe(false)
    expect(savedGameFits({ matchId: 'B', team1Id: 't1', team2Id: 't2' }, B)).toBe(false)
    expect(savedGameFits(null, A)).toBe(false)
  })
})

describe('classifySavedGame', () => {
  it('nothing saved', () => {
    expect(classifySavedGame(null, 'A', matches)).toEqual({ kind: 'none' })
  })
  it("this match's save", () => {
    expect(classifySavedGame(saveOfA, 'A', matches)).toEqual({ kind: 'this' })
  })
  it('another open match of the tournament', () => {
    expect(classifySavedGame(saveOfA, 'B', matches)).toEqual({ kind: 'other', match: A })
  })
  it("a save carrying B's id with A's teams is broken, seen from anywhere", () => {
    const mixed = { matchId: 'B', team1Id: 't1', team2Id: 't2' }
    expect(classifySavedGame(mixed, 'B', matches).kind).toBe('broken')
    expect(classifySavedGame(mixed, 'A', matches).kind).toBe('broken')
  })
  it('a save of a played or unknown match is broken', () => {
    expect(classifySavedGame({ matchId: 'C', team1Id: 't5', team2Id: 't6' }, 'A', matches).kind).toBe('broken')
    expect(classifySavedGame({ team1Id: 'x', team2Id: 'y' }, 'A', matches).kind).toBe('broken')
  })
})
