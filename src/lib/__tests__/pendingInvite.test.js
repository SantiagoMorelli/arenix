import { describe, it, expect, beforeEach } from 'vitest'
import {
  inviteCodeFromPath, savePendingInvite, getPendingInvite, clearPendingInvite,
  safeNextPath, PENDING_INVITE_MAX_AGE_MS,
} from '../pendingInvite'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

describe('inviteCodeFromPath', () => {
  it('reads the code from an invite link', () => {
    expect(inviteCodeFromPath('/join/AB12cd')).toBe('AB12cd')
    expect(inviteCodeFromPath('/join/AB12cd?x=1')).toBe('AB12cd')
  })
  it('ignores other paths and odd codes', () => {
    expect(inviteCodeFromPath('/league/1')).toBeNull()
    expect(inviteCodeFromPath('/join/')).toBeNull()
    expect(inviteCodeFromPath('/join/a%20b')).toBeNull()
    expect(inviteCodeFromPath(undefined)).toBeNull()
  })
})

describe('pending invite storage', () => {
  let storage
  beforeEach(() => { storage = memoryStorage() })

  it('keeps the code until it is cleared', () => {
    savePendingInvite('AB12', { storage, now: 1000 })
    expect(getPendingInvite({ storage, now: 2000 })).toBe('AB12')
    clearPendingInvite({ storage })
    expect(getPendingInvite({ storage, now: 2000 })).toBeNull()
  })

  it('a newer invite replaces the older one', () => {
    savePendingInvite('OLD1', { storage, now: 1000 })
    savePendingInvite('NEW2', { storage, now: 1500 })
    expect(getPendingInvite({ storage, now: 2000 })).toBe('NEW2')
  })

  it('forgets an invite older than a few days', () => {
    savePendingInvite('AB12', { storage, now: 0 })
    expect(getPendingInvite({ storage, now: PENDING_INVITE_MAX_AGE_MS + 1 })).toBeNull()
    expect(storage.getItem('sandnet.pendingInvite')).toBeNull()
  })

  it('ignores bad codes and broken data', () => {
    savePendingInvite('../x', { storage, now: 0 })
    expect(getPendingInvite({ storage, now: 1 })).toBeNull()
    storage.setItem('sandnet.pendingInvite', '{not json')
    expect(getPendingInvite({ storage, now: 1 })).toBeNull()
  })

  it('works without storage', () => {
    expect(() => savePendingInvite('AB12', { storage: null })).not.toThrow()
  })
})

describe('safeNextPath', () => {
  it('keeps paths inside the app', () => {
    expect(safeNextPath('/join/AB12')).toBe('/join/AB12')
    expect(safeNextPath('/league/1?tab=stats')).toBe('/league/1?tab=stats')
  })
  it('never leaves the app', () => {
    expect(safeNextPath('//evil.com')).toBe('/')
    expect(safeNextPath('/\\evil.com')).toBe('/')
    expect(safeNextPath('https://evil.com')).toBe('/')
    expect(safeNextPath('')).toBe('/')
    expect(safeNextPath(null)).toBe('/')
    expect(safeNextPath('/a\nb')).toBe('/')
  })
})
