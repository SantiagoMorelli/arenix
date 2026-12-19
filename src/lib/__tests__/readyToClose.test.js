import { describe, it, expect } from 'vitest'
import { readyToClose } from '../tournament'

const played = (extra = {}) => ({ team1: 'a', team2: 'b', played: true, ...extra })
const groups = [{ id: 'g1', matches: [played(), played()] }]
const ko = (final, third) => ({
  rounds: [
    { id: 'semi', matches: [played(), played()] },
    ...(third ? [{ id: 'third_place', matches: [third] }] : []),
    { id: 'final', matches: [final] },
  ],
})

describe('readyToClose', () => {
  it('is not ready in the group stage, even with every group match played', () => {
    expect(readyToClose({ phase: 'group', status: 'active', groups }).ready).toBe(false)
  })
  it('is not ready in a round robin before the final', () => {
    expect(readyToClose({ phase: 'freeplay', status: 'active', matches: [played()] }).ready).toBe(false)
  })
  it('is not ready while the final is unplayed', () => {
    const t = { phase: 'knockout', status: 'active', groups, knockout: ko(played({ played: false })) }
    expect(readyToClose(t).ready).toBe(false)
  })
  it('is ready once the final is played and nothing is left', () => {
    const t = { phase: 'knockout', status: 'active', groups, knockout: ko(played()) }
    expect(readyToClose(t)).toEqual({ ready: true, thirdPending: false })
  })
  it('asks about the 3rd-place match when the final is played and it is not', () => {
    const t = { phase: 'knockout', status: 'active', groups, knockout: ko(played(), played({ played: false })) }
    expect(readyToClose(t)).toEqual({ ready: true, thirdPending: true })
  })
  it('is plainly ready again once the 3rd-place match is played after the final', () => {
    const t = { phase: 'knockout', status: 'active', groups, knockout: ko(played(), played()) }
    expect(readyToClose(t)).toEqual({ ready: true, thirdPending: false })
  })
  it('is not ready once closed', () => {
    const t = { phase: 'completed', status: 'completed', groups, knockout: ko(played()) }
    expect(readyToClose(t).ready).toBe(false)
  })
})
