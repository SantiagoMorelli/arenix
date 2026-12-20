import { describe, it, expect, beforeEach } from 'vitest'
import {
  inviteCodeFromPath, savePendingInvite, getPendingInvite, clearPendingInvite,
  safeNextPath, PENDING_INVITE_MAX_AGE_MS, invitePath, leagueLinkTarget,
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

describe('invitePath', () => {
  it('builds the invite screen path for a good code', () => {
    expect(invitePath('F3D0E106')).toBe('/join/F3D0E106')
  })
  it('is null for an odd code', () => {
    expect(invitePath('')).toBeNull()
    expect(invitePath('a b')).toBeNull()
    expect(invitePath(undefined)).toBeNull()
  })
})

describe('leagueLinkTarget', () => {
  const base = { code: 'F3D0E106', leagueId: 'L1' }
  it('opens a public league straight away, signed in or not', () => {
    expect(leagueLinkTarget({ ...base, visibility: 'public', signedIn: false })).toEqual({ to: '/league/L1', saveInvite: false })
    expect(leagueLinkTarget({ ...base, visibility: 'public', signedIn: true })).toEqual({ to: '/league/L1', saveInvite: false })
  })
  it('sends a guest on a private league to log in, coming back to the invite', () => {
    const t = leagueLinkTarget({ ...base, visibility: 'private', signedIn: false })
    expect(t).toEqual({ to: '/login?next=%2Fjoin%2FF3D0E106', saveInvite: true })
    // The next path survives Login/Signup and becomes the email's link.
    expect(safeNextPath(decodeURIComponent(t.to.split('next=')[1]))).toBe('/join/F3D0E106')
  })
  it('sends a signed-in outsider of a private league to the invite screen', () => {
    expect(leagueLinkTarget({ ...base, visibility: 'private', signedIn: true, isMember: false })).toEqual({ to: '/join/F3D0E106', saveInvite: false })
  })
  it('opens a private league for its members', () => {
    expect(leagueLinkTarget({ ...base, visibility: 'private', signedIn: true, isMember: true })).toEqual({ to: '/league/L1', saveInvite: false })
  })
  it('falls back to the league when the code is odd', () => {
    expect(leagueLinkTarget({ ...base, code: 'a b', visibility: 'private', signedIn: false })).toEqual({ to: '/league/L1', saveInvite: false })
  })
})
