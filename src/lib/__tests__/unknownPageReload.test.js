import { describe, it, expect } from 'vitest'
import { shouldReloadFor } from '../unknownPageReload'

function memoryStorage() {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }
}

describe('shouldReloadFor', () => {
  it('reloads once per path, then stops', () => {
    const s = memoryStorage()
    expect(shouldReloadFor('/l/good-vibes-only', s)).toBe(true)
    expect(shouldReloadFor('/l/good-vibes-only', s)).toBe(false)
    expect(shouldReloadFor('/l/other', s)).toBe(true)
  })
  it('does not reload when storage fails', () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => {} }
    expect(shouldReloadFor('/x', broken)).toBe(false)
  })
})
