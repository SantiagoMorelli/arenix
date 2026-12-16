import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processTournamentElo } from '../../services/tournamentService';
import { supabase } from '../supabase';

vi.mock('../supabase', () => ({
  supabase: { from: vi.fn() },
}));

/**
 * Minimal in-memory stand-in for the Supabase query builder: enough of
 * select / eq / neq / in / single / update for processTournamentElo.
 */
function fakeDb(tables) {
  const updates = [];
  function from(table) {
    const filters = [];
    let op = 'select';
    let payload = null;
    let returnRows = false;
    let single = false;
    const b = {
      select() { if (op === 'update') returnRows = true; return b; },
      eq(col, val) { filters.push(r => r[col] === val); return b; },
      neq(col, val) { filters.push(r => r[col] !== val); return b; },
      in(col, vals) { filters.push(r => vals.includes(r[col])); return b; },
      update(p) { op = 'update'; payload = p; return b; },
      single() { single = true; return b; },
      then(resolve, reject) {
        try {
          const rows = (tables[table] || []).filter(r => filters.every(f => f(r)));
          if (op === 'update') {
            rows.forEach(r => Object.assign(r, payload));
            updates.push({ table, payload, ids: rows.map(r => r.id) });
            return Promise.resolve({ data: returnRows ? rows.map(r => ({ ...r })) : null, error: null }).then(resolve, reject);
          }
          const data = single ? (rows[0] ? { ...rows[0] } : null) : rows.map(r => ({ ...r }));
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        } catch (e) {
          return Promise.reject(e).then(resolve, reject);
        }
      },
    };
    return b;
  }
  return { from, updates, tables };
}

function league() {
  return {
    tournaments: [
      { id: 'old', league_id: 'L', elo_processed: true },
      { id: 'new', league_id: 'L', elo_processed: false },
    ],
    teams: [
      { id: 'o1', tournament_id: 'old' },
      { id: 'o2', tournament_id: 'old' },
      { id: 'a', tournament_id: 'new' },
      { id: 'b', tournament_id: 'new' },
    ],
    team_players: [
      { team_id: 'o1', player_id: 'p1', id: 'tp1' },
      { team_id: 'o1', player_id: 'absent1', id: 'tp2' },
      { team_id: 'o2', player_id: 'p3', id: 'tp3' },
      { team_id: 'o2', player_id: 'absent2', id: 'tp4' },
      { team_id: 'a', player_id: 'p1', id: 'tp5' },
      { team_id: 'a', player_id: 'p2', id: 'tp6' },
      { team_id: 'b', player_id: 'p3', id: 'tp7' },
      { team_id: 'b', player_id: 'p4', id: 'tp8' },
    ],
    players: [
      { id: 'p1', league_id: 'L', elo: 1000, name: 'P1' },
      { id: 'p2', league_id: 'L', elo: 1000, name: 'P2' },
      { id: 'p3', league_id: 'L', elo: 1000, name: 'P3' },
      { id: 'p4', league_id: 'L', elo: 1000, name: 'P4' },
      { id: 'absent1', league_id: 'L', elo: 990, name: 'A1' },
      { id: 'absent2', league_id: 'L', elo: 4, name: 'A2' },
      { id: 'never', league_id: 'L', elo: 1000, name: 'Never played' },
    ],
    matches: [
      { id: 'm1', tournament_id: 'new', source_type: 'group', team1_id: 'a', team2_id: 'b', winner_id: 'a', played: true },
    ],
  };
}

describe('processTournamentElo', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws if the tournament is already processed', async () => {
    const db = fakeDb({ tournaments: [{ id: 't1', league_id: 'L', elo_processed: true }] });
    supabase.from.mockImplementation(db.from);
    await expect(processTournamentElo('t1')).rejects.toThrow('Tournament Elo already processed');
    expect(db.updates).toHaveLength(0);
  });

  it('applies the attendance adjustment before the match ELO', async () => {
    const db = fakeDb(league());
    supabase.from.mockImplementation(db.from);

    await processTournamentElo('new');

    const elo = Object.fromEntries(db.tables.players.map(p => [p.id, p.elo]));
    // absent1 loses 10, absent2 only has 4 (floor 0) → pool 14, 3.5 each:
    // 3 each plus 2 leftover points to the lowest rated (ties by id: p1, p2)
    expect(elo.absent1).toBe(980);
    expect(elo.absent2).toBe(0);
    expect(elo.never).toBe(1000);
    // Team a (p1 1004, p2 1004) beats team b (p3 1003, p4 1003): +10 / −10
    expect(elo.p1).toBe(1014);
    expect(elo.p2).toBe(1014);
    expect(elo.p3).toBe(993);
    expect(elo.p4).toBe(993);
    // Zero-sum across the league
    const total = Object.values(elo).reduce((s, v) => s + v, 0);
    expect(total).toBe(1000 * 5 + 990 + 4);

    const t = db.tables.tournaments.find(x => x.id === 'new');
    expect(t.elo_processed).toBe(true);
    expect(t.elo_adjustments).toEqual({
      perAbsence: 10,
      absent: [{ playerId: 'absent1', delta: -10 }, { playerId: 'absent2', delta: -4 }],
      attendance: [
        { playerId: 'p1', delta: 4 },
        { playerId: 'p2', delta: 4 },
        { playerId: 'p3', delta: 3 },
        { playerId: 'p4', delta: 3 },
      ],
    });
    expect(t.elo_log).toContain('# Attendance adjustment');
    expect(t.elo_log).toContain('A1: -10');

    // The tournament is marked before any rating changes
    expect(db.updates[0].table).toBe('tournaments');
  });

  it('moves no points when everyone who played before came', async () => {
    const data = league();
    data.players = data.players.filter(p => !p.id.startsWith('absent'));
    const db = fakeDb(data);
    supabase.from.mockImplementation(db.from);

    await processTournamentElo('new');

    const t = db.tables.tournaments.find(x => x.id === 'new');
    expect(t.elo_adjustments).toEqual({ perAbsence: 10, absent: [], attendance: [] });
    const elo = Object.fromEntries(db.tables.players.map(p => [p.id, p.elo]));
    expect(elo).toEqual({ p1: 1010, p2: 1010, p3: 990, p4: 990, never: 1000 });
  });
});
