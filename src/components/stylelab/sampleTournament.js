/**
 * Static sample tournament for the style lab. No Supabase, no real data.
 * Standings rows are precomputed so the lab stays independent of lib/tournament.
 */
export const SAMPLE_TOURNAMENT = {
  name: 'Good Vibes 3',
  league: 'Bondi Beach League',
  date: 'Sat 20 Dec · North Bondi',
  status: 'live',
  teams: {
    t1: { name: 'Sand Sharks', players: ['Santi M.', 'Lucas R.'] },
    t2: { name: 'Bump Set Spike', players: ['Mia K.', 'Tom W.'] },
    t3: { name: 'Net Results', players: ['Ana P.', 'Joe B.'] },
    t4: { name: 'Sunburnt', players: ['Ella S.', 'Max D.'] },
    t5: { name: 'Dig Deep', players: ['Noah L.', 'Ivy C.'] },
    t6: { name: 'Block Party', players: ['Leo F.', 'Zoe H.'] },
    t7: { name: 'Salty Dogs', players: ['Sam T.', 'Kai N.'] },
    t8: { name: 'Ace Ventura', players: ['Lily G.', 'Ben O.'] },
  },
  groups: [
    {
      id: 'A',
      name: 'Group A',
      standings: [
        { team: 't1', p: 3, w: 3, l: 0, pf: 63, pa: 44, pts: 9 },
        { team: 't2', p: 3, w: 2, l: 1, pf: 58, pa: 52, pts: 6 },
        { team: 't3', p: 2, w: 0, l: 2, pf: 31, pa: 42, pts: 0 },
        { team: 't4', p: 2, w: 0, l: 2, pf: 34, pa: 48, pts: 0 },
      ],
      matches: [
        { id: 'a1', status: 'final', t1: 't1', t2: 't2', s1: 21, s2: 17, court: 'Court 1' },
        { id: 'a2', status: 'final', t1: 't3', t2: 't4', s1: 19, s2: 21, court: 'Court 2' },
        { id: 'a3', status: 'final', t1: 't1', t2: 't3', s1: 21, s2: 12, court: 'Court 1' },
        { id: 'a4', status: 'final', t1: 't2', t2: 't4', s1: 21, s2: 13, court: 'Court 2' },
        { id: 'a5', status: 'live', t1: 't1', t2: 't4', s1: 14, s2: 11, court: 'Court 1' },
        { id: 'a6', status: 'upcoming', t1: 't2', t2: 't3', time: '11:40', court: 'Court 2' },
      ],
    },
    {
      id: 'B',
      name: 'Group B',
      standings: [
        { team: 't5', p: 2, w: 2, l: 0, pf: 42, pa: 30, pts: 6 },
        { team: 't7', p: 2, w: 1, l: 1, pf: 38, pa: 37, pts: 3 },
        { team: 't6', p: 2, w: 1, l: 1, pf: 36, pa: 39, pts: 3 },
        { team: 't8', p: 2, w: 0, l: 2, pf: 30, pa: 40, pts: 0 },
      ],
      matches: [
        { id: 'b1', status: 'final', t1: 't5', t2: 't6', s1: 21, s2: 15, court: 'Court 3' },
        { id: 'b2', status: 'final', t1: 't7', t2: 't8', s1: 21, s2: 18, court: 'Court 4' },
        { id: 'b3', status: 'final', t1: 't5', t2: 't7', s1: 21, s2: 15, court: 'Court 3' },
        { id: 'b4', status: 'final', t1: 't6', t2: 't8', s1: 21, s2: 12, court: 'Court 4' },
        { id: 'b5', status: 'upcoming', t1: 't5', t2: 't8', time: '11:40', court: 'Court 3' },
        { id: 'b6', status: 'upcoming', t1: 't6', t2: 't7', time: '12:10', court: 'Court 4' },
      ],
    },
  ],
  knockout: [
    {
      id: 'sf',
      name: 'Semifinals',
      matches: [
        { id: 'k1', status: 'upcoming', t1: 't1', t2: 't7', time: '13:00', court: 'Court 1', seed1: 'A1', seed2: 'B2' },
        { id: 'k2', status: 'upcoming', t1: 't5', t2: 't2', time: '13:00', court: 'Court 2', seed1: 'B1', seed2: 'A2' },
      ],
    },
    {
      id: 'f',
      name: 'Final',
      matches: [{ id: 'k3', status: 'upcoming', t1: null, t2: null, time: '14:00', court: 'Court 1' }],
    },
  ],
  /** Top N of each group go through to the knockout. */
  qualifyPerGroup: 2,
}

export function matchWinner(m) {
  if (m.status !== 'final') return null
  return m.s1 > m.s2 ? m.t1 : m.t2
}
