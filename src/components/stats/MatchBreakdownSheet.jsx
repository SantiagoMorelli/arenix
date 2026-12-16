import { useMemo } from 'react'
import { AppSheet } from '../ui-new'
import { MarcadorFigure } from '../Marcador'
import { computeMatchBreakdown } from '../../lib/tournamentStats'
import { teamText } from '../../lib/teamDisplay'
import { POINT_TYPES } from './pointTypes'
import { calcLeadStats } from '../../lib/matchStats'

/**
 * MatchBreakdownSheet — one match in a bottom sheet, Marcador style:
 *   1. the result: a two-line scoreboard (winner marked "Winner" and in their
 *      team colour, set scores on the right of the "Final" label);
 *   2. how the points were won, type by type, first team orange / second blue
 *      (a total line only for set matches, where the score counts sets);
 *   3. the players, best net score first;
 *   4. biggest lead and lead changes as two big numbers.
 * The sheet is already a surface card, so sections sit straight on it,
 * split by lines, instead of boxes inside the box.
 *
 * Props:
 *   open     boolean
 *   onClose  fn
 *   match    in-memory match (team1, team2, score1, score2, winner, log, sets, label)
 *   tournament — needed for team lookup (tournament.teams)
 *   leaguePlayers — full league roster
 *   recordTitle? string — e.g. "Most Dominant" — surfaces context when opened
 *                          via a Match Record card
 */

const KICKER = 'text-[12px] font-semibold tracking-[0.08em] uppercase'

export default function MatchBreakdownSheet({
  open, onClose, match, tournament, leaguePlayers, recordTitle,
}) {
  const breakdown = useMemo(
    () => match ? computeMatchBreakdown(match, leaguePlayers, tournament?.teams || []) : null,
    [match, leaguePlayers, tournament],
  )

  const lead = useMemo(
    () => match?.log?.length ? calcLeadStats(match.log) : null,
    [match],
  )

  if (!match || !breakdown) {
    return <AppSheet open={open} onClose={onClose} />
  }

  const { team1, team2 } = breakdown
  const winnerSide = match.winner === match.team1 ? 1 : match.winner === match.team2 ? 2 : null
  const nameOf = (teamId) => teamText(tournament?.teams, teamId, leaguePlayers)

  const typeRows = POINT_TYPES
    .map(pt => ({ pt, v1: team1.byType[pt.id] || 0, v2: team2.byType[pt.id] || 0 }))
    .filter(r => r.v1 + r.v2 > 0)

  const players = [
    ...team1.perPlayer.map(p => ({ ...p, side: 1 })),
    ...team2.perPlayer.map(p => ({ ...p, side: 2 })),
  ].sort((a, b) => (b.points - b.errors) - (a.points - a.errors) || b.points - a.points)
  const showPlayers = players.some(p => p.points > 0 || p.errors > 0)

  const sideColor = side => side === 1 ? 'text-accent' : 'text-free'
  // In a set match the big score counts sets, so total points add something.
  const setMatch = (match.sets?.length || 0) > 1

  return (
    <AppSheet
      open={open}
      onClose={onClose}
      title={recordTitle || match.label || 'Match breakdown'}
    >
      {recordTitle && match.label && (
        <span className={`block -mt-1 mb-3 ${KICKER} text-dim`}>{match.label}</span>
      )}

      {/* 1. Result */}
      <div className="mb-6">
        <div className="flex items-baseline justify-between gap-3">
          <span className={`${KICKER} text-dim`}>Final</span>
          {match.sets?.length > 1 && (
            <span className="text-[13px] font-semibold text-dim">
              {match.sets.map(s => `${s.s1}–${s.s2}`).join(' · ')}
            </span>
          )}
        </div>
        {[
          { side: 1, teamId: team1.teamId, score: match.score1 || 0 },
          { side: 2, teamId: team2.teamId, score: match.score2 || 0 },
        ].map(({ side, teamId, score }, i) => {
          const won = winnerSide === side
          return (
            <div key={side} className={`flex items-center gap-3 py-2.5 ${i === 0 ? 'border-b border-line' : ''}`}>
              <span className="flex-1 min-w-0">
                {won && <span className={`block ${KICKER} ${sideColor(side)}`}>Winner</span>}
                <span className={`block truncate text-[17px] ${won ? `font-bold ${sideColor(side)}` : 'font-semibold text-text'}`}>
                  {nameOf(teamId)}
                </span>
              </span>
              <span className={`shrink-0 font-display text-[44px] leading-none ${won ? sideColor(side) : 'text-dim'}`}>
                {score}
              </span>
            </div>
          )
        })}
      </div>

      {/* 2. How points were won */}
      {typeRows.length > 0 && (
        <>
          <h3 className="m-0 mb-2 font-display font-normal text-[28px] leading-none text-text">How points were won</h3>
          <div className="mb-6">
            <div className="flex justify-between items-baseline gap-3 pt-1">
              <span className={`${KICKER} text-accent truncate`}>{nameOf(team1.teamId)}</span>
              <span className={`${KICKER} text-free truncate text-right`}>{nameOf(team2.teamId)}</span>
            </div>
            {typeRows.map(({ pt, v1, v2 }, i) => {
              const total = Math.max(1, v1 + v2)
              const last = i === typeRows.length - 1 && !setMatch
              return (
                <div key={pt.id} className={`py-3 ${last ? '' : 'border-b border-line'}`}>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="font-display text-[26px] leading-none text-accent w-10">{v1}</span>
                    <span className={`${KICKER} text-dim text-center`}>{pt.label}</span>
                    <span className="font-display text-[26px] leading-none text-free w-10 text-right">{v2}</span>
                  </div>
                  <div className="flex h-[6px] gap-[2px] rounded-full overflow-hidden bg-alt">
                    {v1 > 0 && <div className="bg-accent" style={{ width: `${(v1 / total) * 100}%` }} />}
                    {v2 > 0 && <div className="bg-free" style={{ width: `${(v2 / total) * 100}%` }} />}
                  </div>
                </div>
              )
            })}
            {setMatch && (
              <div className="flex items-center justify-between py-3">
                <span className="font-display text-[32px] leading-none text-accent">{team1.total}</span>
                <span className={`${KICKER} text-dim`}>Total points</span>
                <span className="font-display text-[32px] leading-none text-free">{team2.total}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* 3. Players */}
      {showPlayers && (
        <>
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h3 className="m-0 font-display font-normal text-[28px] leading-none text-text">Players</h3>
            <span className="text-[12px] font-semibold text-dim">Net = points − errors</span>
          </div>
          <div className="mb-6">
            {players.map((p, i) => {
              const net = p.points - p.errors
              return (
                <div key={p.pid} className={`flex items-center gap-3 py-3 ${i === players.length - 1 ? '' : 'border-b border-line'}`}>
                  <span className="flex-1 min-w-0">
                    <span className={`block truncate text-[16px] font-semibold ${sideColor(p.side)}`}>{p.name}</span>
                    <span className="block text-[13px] text-dim">
                      {p.points} {p.points === 1 ? 'point' : 'points'}
                      {p.errors > 0 && <span className="text-error"> · {p.errors} {p.errors === 1 ? 'error' : 'errors'}</span>}
                    </span>
                  </span>
                  <span className="shrink-0 flex items-baseline gap-1">
                    <span className={`font-display text-[30px] leading-none ${net < 0 ? 'text-error' : 'text-text'}`}>
                      {net > 0 ? `+${net}` : net}
                    </span>
                    <span className="text-[13px] text-dim">net</span>
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* 4. Shape of the match */}
      {lead && lead.maxLead > 0 && (
        <div className="pt-4 border-t border-line flex gap-4">
          <MarcadorFigure value={`+${lead.maxLead}`} label="Biggest lead" />
          <MarcadorFigure value={lead.changes} label="Lead changes" />
        </div>
      )}
    </AppSheet>
  )
}
