import { describe, it, expect } from 'vitest'
import { isMatchLive, scorerMovedAway } from '../tournament'

describe('isMatchLive', () => {
  it('is live when claimed and not played', () => {
    expect(isMatchLive({ played: false, startedAt: '2026-12-19T01:07:39Z' })).toBe(true)
  })
  it('is not live once played', () => {
    expect(isMatchLive({ played: true, startedAt: '2026-12-19T01:07:39Z' })).toBe(false)
  })
  it('is not live without a claim', () => {
    expect(isMatchLive({ played: false, startedAt: null })).toBe(false)
    expect(isMatchLive(null)).toBe(false)
  })
})

describe('scorerMovedAway', () => {
  const me = 'phone-a'
  it('is false while the match is this phone’s or nobody’s', () => {
    expect(scorerMovedAway({ played: false, scorerDevice: me }, me)).toBe(false)
    expect(scorerMovedAway({ played: false, scorerDevice: null }, me)).toBe(false)
  })
  it('is true once another phone took it over', () => {
    expect(scorerMovedAway({ played: false, scorerDevice: 'phone-b' }, me)).toBe(true)
  })
  it('is true when it was finished elsewhere or entered by hand', () => {
    expect(scorerMovedAway({ played: true, scorerDevice: 'phone-b' }, me)).toBe(true)
    expect(scorerMovedAway({ played: true, scorerDevice: null }, me)).toBe(true)
  })
  it('is false when this phone already saved it', () => {
    expect(scorerMovedAway({ played: true, scorerDevice: me }, me)).toBe(false)
  })
  it('counts a failed check as not moved', () => {
    expect(scorerMovedAway(null, me)).toBe(false)
    expect(scorerMovedAway({ played: false, scorerDevice: 'phone-b' }, null)).toBe(false)
  })
})
