import { describe, it, expect, beforeEach } from 'vitest'
import { readMyLeagues, saveMyLeagues, readPublicLeagues, savePublicLeagues } from '../homeCache'

let store
beforeEach(() => {
  store = {}
  globalThis.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v) },
    removeItem: k => { delete store[k] },
  }
})

describe('homeCache', () => {
  it('returns null when nothing is saved', () => {
    expect(readMyLeagues('u1')).toBeNull()
    expect(readPublicLeagues()).toBeNull()
  })

  it('keeps My leagues per user', () => {
    saveMyLeagues('u1', [{ id: 'a' }])
    expect(readMyLeagues('u1')).toEqual([{ id: 'a' }])
    expect(readMyLeagues('u2')).toBeNull()
    expect(readMyLeagues(undefined)).toBeNull()
  })

  it('saves the public leagues', () => {
    savePublicLeagues([{ id: 'p' }])
    expect(readPublicLeagues()).toEqual([{ id: 'p' }])
  })

  it('ignores broken, old or non-list entries', () => {
    store['arenix.home.publicLeagues'] = '{bad'
    expect(readPublicLeagues()).toBeNull()

    store['arenix.home.myLeagues.u1'] = JSON.stringify({ v: 1, at: Date.now() - 31 * 86400000, data: [] })
    expect(readMyLeagues('u1')).toBeNull()

    saveMyLeagues('u1', null)
    expect(readMyLeagues('u1')).toBeNull()
  })
})
