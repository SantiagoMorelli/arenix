import { describe, it, expect } from 'vitest';
import { computeEloTimelines } from '../leagueInsights';

describe('computeEloTimelines with attendance adjustments', () => {
  const league = {
    players: [
      { id: 'p1', name: 'P1', elo: 1014 },
      { id: 'p2', name: 'P2', elo: 993 },
      { id: 'x', name: 'X', elo: 990 },
    ],
    tournaments: [
      {
        id: 't1', name: 'Old', date: '2026-01-01', elo_processed: true,
        teams: [{ id: 'a', players: ['p1'] }, { id: 'b', players: ['x'] }],
        groups: [{ matches: [{ id: 'm1', team1: 'a', team2: 'b', winner: 'b', played: true }] }],
      },
      {
        id: 't2', name: 'New', date: '2026-02-01', elo_processed: true,
        elo_adjustments: {
          perAbsence: 10,
          absent: [{ playerId: 'x', delta: -10 }],
          attendance: [{ playerId: 'p1', delta: 5 }, { playerId: 'p2', delta: 5 }],
        },
        teams: [{ id: 'c', players: ['p1'] }, { id: 'd', players: ['p2'] }],
        groups: [{ matches: [{ id: 'm2', team1: 'c', team2: 'd', winner: 'c', played: true }] }],
      },
    ],
  };

  it('lists matches and the adjustment per tournament', () => {
    const { history } = computeEloTimelines(league);
    expect(history.get('x')).toEqual([
      { tournamentId: 't1', name: 'Old', date: '2026-01-01', played: true, adjustment: 0, adjustmentKind: null, matches: 10 },
      { tournamentId: 't2', name: 'New', date: '2026-02-01', played: false, adjustment: -10, adjustmentKind: 'absent', matches: 0 },
    ]);
    const p2 = history.get('p2');
    expect(p2).toHaveLength(1);
    expect(p2[0]).toMatchObject({ tournamentId: 't2', played: true, adjustment: 5, adjustmentKind: 'attendance' });
  });

  it('includes the adjustment in the ELO curve', () => {
    const { byPlayer } = computeEloTimelines(league);
    const x = byPlayer.get('x').map(pt => pt.elo);
    // 1000 → 1010 after winning, → 1000 after missing t2; anchored to 990
    expect(x[2] - x[1]).toBe(-10);
  });
});
