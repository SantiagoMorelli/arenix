/**
 * What decides the order of each standings table, in the order the code
 * applies it, as short lines for the legend under the table.
 * Keep in step with calcGroupStandings / calcOverallStandings
 * (lib/tournament.js, lib/standings.js), applyH2HTieBreakers and
 * calcFinalStandings: the tests in __tests__/rankingOrder.test.js check
 * each step against them.
 *
 *   kind: 'table'     — group tables and the round-robin table
 *         'final'     — a tournament's Final standings
 *         'freeplay'  — a free-play session's standings (no admin tie-break)
 *   hasKnockout: the Final standings start with how far each team got
 */
const SHARED = ['Wins', 'Head to head (between the tied teams)', '+/-', 'PF']

export function rankingOrder(kind = 'table', { hasKnockout = false } = {}) {
  if (kind === 'freeplay') return [...SHARED, 'Team name']
  const order = [...SHARED, 'Admin tie-break']
  if (kind === 'final' && hasKnockout) return ['How far the team got', ...order]
  return order
}
