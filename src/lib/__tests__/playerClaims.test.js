import { describe, it, expect } from 'vitest'
import { playerClaimState, filterClaimable, cleanOwnPlayerName, normalizeClaim } from '../playerClaims'

const members = [{ userId: 'u1' }, { userId: 'u2' }]
const players = [
  { id: 'p1', name: 'Tomás', userId: null },
  { id: 'p2', name: 'ana', userId: 'u2' },
  { id: 'p3', name: 'Bruno', userId: null },
]

describe('playerClaimState', () => {
  it('a new member sees the players without an account, by name', () => {
    const s = playerClaimState({ userId: 'u1', members, players })
    expect(s.isMember).toBe(true)
    expect(s.myPlayer).toBeNull()
    expect(s.pending).toBeNull()
    expect(s.claimable.map(p => p.id)).toEqual(['p3', 'p1'])
  })

  it('someone already linked has their player', () => {
    const s = playerClaimState({ userId: 'u2', members, players })
    expect(s.myPlayer.id).toBe('p2')
  })

  it('an open request is shown with its player', () => {
    const claims = [{ id: 'c1', playerId: 'p1', status: 'pending' }]
    const s = playerClaimState({ userId: 'u1', members, players, claims })
    expect(s.pending.player.name).toBe('Tomás')
    expect(s.lastRejected).toBeNull()
  })

  it('says when the newest request was turned down', () => {
    const claims = [{ id: 'c2', playerId: 'p3', status: 'rejected' }, { id: 'c1', playerId: 'p1', status: 'rejected' }]
    const s = playerClaimState({ userId: 'u1', members, players, claims })
    expect(s.lastRejected.id).toBe('p3')
  })

  it('a request for a player that is gone is ignored', () => {
    const claims = [{ id: 'c1', playerId: 'gone', status: 'pending' }]
    expect(playerClaimState({ userId: 'u1', members, players, claims }).pending).toBeNull()
  })

  it('not a member, or signed out', () => {
    expect(playerClaimState({ userId: 'u9', members, players }).isMember).toBe(false)
    expect(playerClaimState({ userId: null, members, players }).isMember).toBe(false)
  })
})

describe('filterClaimable', () => {
  it('ignores accents and case', () => {
    expect(filterClaimable(players, 'tomas').map(p => p.id)).toEqual(['p1'])
    expect(filterClaimable(players, '  ').length).toBe(3)
  })
})

describe('cleanOwnPlayerName', () => {
  it('tidies spaces and checks the length', () => {
    expect(cleanOwnPlayerName('  Cam   B ')).toBe('Cam B')
    expect(cleanOwnPlayerName('   ')).toBeNull()
    expect(cleanOwnPlayerName('x'.repeat(41))).toBeNull()
  })
})

describe('normalizeClaim', () => {
  it('maps a row with the requester profile', () => {
    const c = normalizeClaim({ id: 'c', league_id: 'l', player_id: 'p', user_id: 'u', status: 'pending', created_at: 't', profiles: { full_name: 'Bea' } })
    expect(c).toMatchObject({ id: 'c', leagueId: 'l', playerId: 'p', userId: 'u', status: 'pending', fullName: 'Bea', avatarUrl: null })
  })
})
