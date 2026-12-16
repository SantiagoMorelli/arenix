import { ChevronRight } from 'lucide-react'
import { AppSheet } from '../../ui-new'
import { MarcadorFigure } from '../../Marcador'
import { describeTeam } from '../../../lib/teamDisplay'

function formatDate(ms) {
  if (!ms) return ''
  const d = new Date(ms)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function teamName(teamId, tournament) {
  const team = tournament?.teams?.find(t => t.id === teamId)
  if (!team) return 'Opponent'
  return describeTeam(team, tournament?.players || []).text
}

function pointsForPlayer(match, pid) {
  let pts = 0
  for (const e of match.log || []) {
    if (e.scoringPlayerId === pid) pts++
  }
  return pts
}

/**
 * One tournament of yours: record, points and aces as three big numbers,
 * then one row per match ("WON · Nov 21", the opponent, the sets) with your
 * points as the big number. Tap a match for its point-by-point log.
 */
export default function MatchDrillSheet({
  open,
  onClose,
  tournament,
  rawTournament,
  onSelect,
}) {
  const matches = tournament?.matches || []
  const wins = tournament?.wins || 0
  const losses = tournament?.losses || 0

  return (
    <AppSheet open={open} onClose={onClose} title={tournament?.tournamentName || 'Tournament'}>
      {/* Summary */}
      <div className="flex gap-3 pb-4 mb-1 border-b border-line">
        <MarcadorFigure value={`${wins}–${losses}`} label="Record" />
        {tournament?.points != null && <MarcadorFigure value={tournament.points} label="My points" />}
        {tournament?.aces != null && <MarcadorFigure value={tournament.aces} label="Aces" />}
      </div>

      {/* Match list */}
      {matches.length === 0 ? (
        <div className="text-center text-[15px] text-dim py-6">No matches</div>
      ) : (
        <div>
          {matches.map((a, i) => {
            const m = a.match
            const won = m.winner === a.playerTeamId
            const myPts = pointsForPlayer(m, a.pid)
            const opp = teamName(a.opposingTeamId, rawTournament)
            const setsStr = (m.sets || []).map(s => `${s.s1}-${s.s2}`).join(' / ')
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect(a)}
                className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${i < matches.length - 1 ? 'border-b border-line' : ''}`}
              >
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
                    <span className={won ? 'text-success' : 'text-error'}>{won ? 'Won' : 'Lost'}</span>
                    {formatDate(a.date) && ` · ${formatDate(a.date)}`}
                  </span>
                  <span className="text-[16px] font-semibold text-text truncate">vs {opp}</span>
                  <span className="text-[13px] text-dim truncate">{setsStr || `${m.score1}-${m.score2}`}</span>
                </span>
                <span className="shrink-0 flex items-baseline gap-1">
                  <span className="font-display text-[28px] leading-none text-text">{myPts}</span>
                  <span className="text-[13px] text-dim">pts</span>
                </span>
                <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />
              </button>
            )
          })}
        </div>
      )}
    </AppSheet>
  )
}
