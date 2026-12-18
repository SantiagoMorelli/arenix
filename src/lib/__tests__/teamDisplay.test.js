import { describe, it, expect } from 'vitest'
import { describeTeam, describeTeamById, teamNumber, teamText, teamNumberLabel, withTeamNumber } from '../teamDisplay.js'

const players = [
  { id: 'a', name: 'Adelaide Smith', nickname: 'Ade' },
  { id: 'b', name: 'Jackito' },
  { id: 'c', name: 'Mati' },
  { id: 'd', displayName: 'Lu' },
]

describe('teamNumber', () => {
  it('reads the draw number from an app-made name', () => {
    expect(teamNumber({ name: 'Team 7' })).toBe(7)
    expect(teamNumber({ name: 'team12 ' })).toBe(12)
    expect(teamNumber({ name: 'Los Pibes' })).toBe(null)
  })
})

describe('describeTeam', () => {
  it('pairs show only the names, never the draw number', () => {
    const d = describeTeam({ name: 'Team 7', players: ['a', 'b'] }, players)
    expect(d.badge).toBe(null)
    expect(d.number).toBe(7)
    expect(d.title).toBe('Ade & Jackito')
    expect(d.subtitle).toBe(null)
    expect(d.text).toBe('Ade & Jackito')
  })

  it('a chosen name goes under a pair', () => {
    const d = describeTeam({ name: 'Los Pibes', players: ['a', 'b'] }, players)
    expect(d.title).toBe('Ade & Jackito')
    expect(d.subtitle).toBe('Los Pibes')
    expect(d.text).toBe('Ade & Jackito · Los Pibes')
  })

  it('teams of 3 or 4 show the team on top and first names under it', () => {
    const d = describeTeam({ name: 'Team 3', players: ['a', 'b', 'c', 'd'] }, players)
    expect(d.large).toBe(true)
    expect(d.labelled).toBe(true)
    expect(d.title).toBe('Team 3')
    expect(d.subtitle).toBe('Ade, Jackito, Mati, Lu')
    expect(d.text).toBe('Team 3')
    expect(d.full).toBe('Team 3 · Ade, Jackito, Mati, Lu')
  })

  it('a team of 3+ with a chosen name shows that name on top', () => {
    const d = describeTeam({ name: 'Los Pibes', players: ['a', 'b', 'c'] }, players)
    expect(d.title).toBe('Los Pibes')
    expect(d.subtitle).toBe('Ade, Jackito, Mati')
    expect(withTeamNumber(d, true)).toBe(d)
  })

  it('a team of 3+ with no name or number keeps the first names', () => {
    const d = describeTeam({ name: '', players: ['a', 'b', 'c', 'd'] }, players)
    expect(d.labelled).toBe(false)
    expect(d.title).toBe('Ade, Jackito, Mati, Lu')
    expect(d.subtitle).toBe(null)
    expect(d.text).toBe('Ade, Jackito, Mati, Lu')
    expect(d.full).toBe('Ade, Jackito, Mati, Lu')
  })

  it('cuts a long team of 3 or 4 to two names and a count', () => {
    const long = [
      { id: 'w', name: 'Laura Pérez' }, { id: 'x', name: 'Santiago Morelli' },
      { id: 'y', name: 'Guadalupe Ruiz' }, { id: 'z', name: 'Maximiliano Sosa' },
    ]
    const d = describeTeam({ name: 'Team 4', players: ['w', 'x', 'y', 'z'] }, long)
    expect(d.title).toBe('Team 4')
    expect(d.subtitle).toBe('Laura, Santiago +2')
    expect(d.full).toBe('Team 4 · Laura Pérez, Santiago Morelli, Guadalupe Ruiz, Maximiliano Sosa')
  })

  it('falls back to the team name when players are not loaded', () => {
    const d = describeTeam({ name: 'Team 2', players: ['a', 'b'] }, [])
    expect(d.title).toBe('Team 2')
    expect(d.text).toBe('Team 2')
  })

  it('takes other names through nameOf', () => {
    const d = describeTeam({ name: 'Team 1', players: ['a', 'free_Juan'] }, [], {
      nameOf: pid => (pid.startsWith('free_') ? pid.slice(5) : 'Ade'),
    })
    expect(d.text).toBe('Ade & Juan')
  })

  it('handles a missing team', () => {
    expect(describeTeamById([], null).title).toBe('TBD')
    expect(teamText([], 'x')).toBe('?')
  })
})

describe('withTeamNumber', () => {
  it('leaves the team as it is while numbers are off', () => {
    const d = describeTeam({ name: 'Team 4', players: ['a', 'b'] }, players)
    expect(withTeamNumber(d, false)).toBe(d)
  })

  it('puts "Team 4" under the names when numbers are on', () => {
    const d = withTeamNumber(describeTeam({ name: 'Team 4', players: ['a', 'b'] }, players), true)
    expect(d.title).toBe('Ade & Jackito')
    expect(d.subtitle).toBe('Team 4')
    expect(d.text).toBe('Ade & Jackito')
  })

  it('a chosen name has no number to add', () => {
    const d = describeTeam({ name: 'Los Pibes', players: ['a', 'b'] }, players)
    expect(withTeamNumber(d, true).subtitle).toBe('Los Pibes')
  })

  it('does not repeat the number when it is already the title', () => {
    const d = describeTeam({ name: 'Team 4', players: ['a', 'b'] }, [])
    expect(d.title).toBe('Team 4')
    expect(withTeamNumber(d, true).subtitle).toBe(null)
  })

  it('labels only teams that have a draw number', () => {
    expect(teamNumberLabel(describeTeam({ name: 'Team 12', players: ['a'] }, players))).toBe('Team 12')
    expect(teamNumberLabel(describeTeam({ name: 'Los Pibes', players: ['a'] }, players))).toBe(null)
    expect(teamNumberLabel(describeTeam(null))).toBe(null)
  })
})
