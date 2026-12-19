import { describe, it, expect } from 'vitest'
import { readyToAdvance } from '../tournament'

const m = (played) => ({ team1: 'a', team2: 'b', played })

describe('readyToAdvance', () => {
  it('is ready when every group match is played in the group stage', () => {
    expect(readyToAdvance({ phase: 'group', status: 'active', groups: [{ matches: [m(true), m(true)] }] })).toBe(true)
  })
  it('waits while a group match is left', () => {
    expect(readyToAdvance({ phase: 'group', status: 'active', groups: [{ matches: [m(true), m(false)] }] })).toBe(false)
  })
  it('is not ready once the knockout exists', () => {
    expect(readyToAdvance({ phase: 'knockout', status: 'active', groups: [{ matches: [m(true)] }] })).toBe(false)
  })
  it('is ready in a round robin with every match played', () => {
    expect(readyToAdvance({ phase: 'freeplay', status: 'active', groups: [], matches: [m(true), m(true)] })).toBe(true)
  })
  it('is not ready with no matches or once closed', () => {
    expect(readyToAdvance({ phase: 'freeplay', status: 'active', groups: [], matches: [] })).toBe(false)
    expect(readyToAdvance({ phase: 'completed', status: 'completed', groups: [{ matches: [m(true)] }] })).toBe(false)
  })
})
