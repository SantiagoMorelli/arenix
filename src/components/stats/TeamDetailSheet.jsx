import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { AppSheet } from '../ui-new'
import { MarcadorFigure } from '../Marcador'
import { computeTeamTournamentTotals } from '../../lib/tournamentStats'
import { describeTeam, withTeamNumber } from '../../lib/teamDisplay'
import { useTeamNumbers } from '../../contexts/TeamNumbersContext'

/**
 * TeamDetailSheet — bottom sheet for one row of the final standings.
 *
 * Top: three big numbers (wins, points scored, mistakes). Then each player
 * with their net score (points − errors) as a big number; tapping a player
 * asks the parent to open the per-player sheet via `onSelectPlayer(pid)`.
 *
 * Props:
 *   open, onClose
 *   team             — { id, name, players: [pid] }
 *   allMatches       — flattened tournament matches (from getAllMatches)
 *   leaguePlayers
 *   onSelectPlayer   — (pid) => void
 */
export default function TeamDetailSheet({
  open, onClose, team, allMatches = [], leaguePlayers = [], onSelectPlayer,
}) {
  const { show: showNumber } = useTeamNumbers()
  const totals = useMemo(
    () => team ? computeTeamTournamentTotals(team, allMatches, leaguePlayers) : null,
    [team, allMatches, leaguePlayers],
  )

  if (!team || !totals) {
    return <AppSheet open={open} onClose={onClose} />
  }

  const d = withTeamNumber(describeTeam(team, leaguePlayers), showNumber)

  return (
    <AppSheet open={open} onClose={onClose} title={d.title}>
      {d.subtitle && <div className="-mt-2 mb-4 text-[14px] text-dim">{d.subtitle}</div>}

      {/* Headline numbers */}
      <div className="flex gap-3 mb-6">
        <MarcadorFigure value={totals.wins} label="Wins" />
        <MarcadorFigure value={totals.pointsScored} label="Points" />
        <MarcadorFigure value={totals.mistakes} label="Mistakes" tone="error" />
      </div>

      <div className="flex items-baseline justify-between gap-3 mb-2">
        <span className="font-display text-[26px] leading-none text-text">Players</span>
        <span className="text-[12px] font-semibold text-dim">Net = points − errors</span>
      </div>
      <div className="bg-alt rounded-[18px] px-4">
        {totals.perPlayer.length === 0 ? (
          <div className="text-[15px] text-dim py-4">No players on this team.</div>
        ) : (
          totals.perPlayer.map((p, i) => {
            const isLast = i === totals.perPlayer.length - 1
            const netCls = p.net < 0 ? 'text-error' : p.net > 0 ? 'text-text' : 'text-dim'
            return (
              <button
                key={p.pid}
                type="button"
                onClick={() => onSelectPlayer?.(p.pid)}
                className={`w-full flex items-center gap-3 py-3 text-left bg-transparent border-0 cursor-pointer active:opacity-70 ${isLast ? '' : 'border-b border-line'}`}
              >
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[16px] font-semibold text-text truncate">{p.name}</span>
                  <span className="text-[13px] text-dim">{p.points} points · {p.errors} errors</span>
                </span>
                <span className={`font-display text-[30px] leading-none ${netCls}`}>
                  {p.net > 0 ? `+${p.net}` : p.net}
                </span>
                <ChevronRight size={18} className="text-dim flex-shrink-0" />
              </button>
            )
          })
        )}
      </div>
    </AppSheet>
  )
}
