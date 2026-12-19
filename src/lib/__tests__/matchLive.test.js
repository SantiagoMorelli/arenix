import { describe, it, expect } from 'vitest'
import { isMatchLive } from '../tournament'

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
