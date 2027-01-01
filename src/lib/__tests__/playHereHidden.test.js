import { describe, it, expect } from 'vitest'
import { isPlayHereHidden, hidePlayHere, PLAY_HERE_HIDDEN_MAX } from '../playHereHidden'

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v) },
    removeItem: k => { delete data[k] },
    data,
  }
}

describe('playHereHidden', () => {
  it('shows by default and hides only the league that was hidden', () => {
    const storage = memoryStorage()
    expect(isPlayHereHidden('a', { storage })).toBe(false)
    hidePlayHere('a', { storage })
    expect(isPlayHereHidden('a', { storage })).toBe(true)
    expect(isPlayHereHidden('b', { storage })).toBe(false)
  })

  it('ignores missing ids and bad stored data', () => {
    const storage = memoryStorage({ 'sandnet.playHereHidden': 'not json' })
    expect(isPlayHereHidden('a', { storage })).toBe(false)
    hidePlayHere(null, { storage })
    hidePlayHere('a', { storage })
    expect(isPlayHereHidden('a', { storage })).toBe(true)
    expect(isPlayHereHidden(undefined, { storage })).toBe(false)
  })

  it('keeps one entry per league and only the newest ones', () => {
    const storage = memoryStorage()
    hidePlayHere('a', { storage })
    hidePlayHere('a', { storage })
    expect(JSON.parse(storage.data['sandnet.playHereHidden'])).toEqual(['a'])
    for (let i = 0; i < PLAY_HERE_HIDDEN_MAX; i++) hidePlayHere(`l${i}`, { storage })
    expect(isPlayHereHidden('a', { storage })).toBe(false)
    expect(isPlayHereHidden(`l${PLAY_HERE_HIDDEN_MAX - 1}`, { storage })).toBe(true)
  })

  it('does nothing without storage', () => {
    expect(isPlayHereHidden('a', { storage: null })).toBe(false)
  })
})
