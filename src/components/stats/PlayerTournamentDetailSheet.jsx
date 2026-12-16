import { useMemo } from 'react'
import { AppSheet } from '../ui-new'
import { MarcadorFigure, MarcadorLabel } from '../Marcador'
import { computePlayerTournamentBreakdown } from '../../lib/tournamentStats'
import { POINT_TYPES, ERROR_SUBTYPES } from './pointTypes'

function Line({ label, value, tone, last }) {
  const color = tone === 'error' ? 'text-error' : tone === 'success' ? 'text-success' : 'text-text'
  return (
    <div className={`flex items-center gap-3 py-2.5 ${last ? '' : 'border-b border-line'}`}>
      <span className="flex-1 min-w-0 text-[15px] font-semibold text-text truncate">{label}</span>
      <span className={`font-display text-[24px] leading-none shrink-0 ${color}`}>{value}</span>
    </div>
  )
}

function Group({ children }) {
  return <MarcadorLabel className="text-dim mt-5 mb-0.5">{children}</MarcadorLabel>
}

/**
 * PlayerTournamentDetailSheet — one player's numbers in this tournament:
 * points, errors and net as three big numbers, then (with detailed scoring)
 * plain lists for points by shot, errors by action and serving.
 *
 * Props:
 *   open, onClose
 *   playerId
 *   playerName
 *   allMatches
 */
export default function PlayerTournamentDetailSheet({
  open, onClose, playerId, playerName, allMatches = [],
  scoringLevel = 3,
}) {
  const data = useMemo(
    () => playerId ? computePlayerTournamentBreakdown(playerId, allMatches, scoringLevel) : null,
    [playerId, allMatches, scoringLevel],
  )

  if (!playerId || !data) {
    return <AppSheet open={open} onClose={onClose} />
  }

  const hasDetailedBreakdown = scoringLevel >= 3
  const scoringTypes = POINT_TYPES.filter(pt => pt.id !== 'error')
  const errorTypes = ERROR_SUBTYPES.filter(es => es.id !== 'untyped' || (data.errorsByType.untyped || 0) > 0)

  const net = data.points - data.errors
  const netTone = net > 0 ? 'success' : net < 0 ? 'error' : undefined

  return (
    <AppSheet open={open} onClose={onClose} title={playerName || 'Player'}>
      {/* Headline numbers */}
      <div className="flex gap-3">
        <MarcadorFigure value={data.points} label="Points" />
        <MarcadorFigure value={data.errors} label="Errors" tone={data.errors > 0 ? 'error' : undefined} />
        <MarcadorFigure value={net > 0 ? `+${net}` : net} label="Net" tone={netTone} />
      </div>

      {hasDetailedBreakdown && (
        <>
          <div className="text-[14px] text-dim mt-3">
            {data.matchesPlayed} {data.matchesPlayed === 1 ? 'match' : 'matches'} · {data.setsPlayed} {data.setsPlayed === 1 ? 'set' : 'sets'}
          </div>

          <Group>Points by shot</Group>
          {scoringTypes.map((pt, i) => (
            <Line key={pt.id} label={pt.label} value={data.byType[pt.id] || 0} last={i === scoringTypes.length - 1} />
          ))}

          <Group>Errors by action</Group>
          {errorTypes.map((es, i) => (
            <Line
              key={es.id}
              label={es.label}
              value={data.errorsByType[es.id] || 0}
              tone={(data.errorsByType[es.id] || 0) > 0 ? 'error' : undefined}
              last={i === errorTypes.length - 1}
            />
          ))}
          {data.errorsByType.untyped > 0 && (
            <div className="text-[13px] text-dim mt-1">Untyped = errors logged before the action was recorded.</div>
          )}

          <Group>Serving</Group>
          <Line label="Serves" value={data.serves} />
          <Line label="Points won on serve" value={`${data.serveWinPct}%`} />
          <Line label="Aces" value={data.serveAces} last />
          <div className="text-[13px] text-dim mt-1">Points won on serve = points the team won on this player's serves.</div>
        </>
      )}
    </AppSheet>
  )
}
