import { useMemo, lazy, Suspense } from 'react'
import { ChevronLeft } from 'lucide-react'
import { BigButton } from '../mixto/MixtoParts'
import { describeTeam } from '../../lib/teamDisplay'

// The charts (recharts) are big: load them only when a match's stats open.
const GameStats = lazy(() => import('../GameStats'))

const STATS_LOADING = <div className="pt-6 text-center text-[15px] text-dim">Loading stats…</div>

// Large screens: header and body content follow the DESK column (728px on
// tablets, up to 1136px on laptops) while the overlay itself stays full-bleed.
const BAR_PAD = 'md:px-[max(1rem,calc((100%_-_728px)/2))] lg:px-[max(2rem,calc((100%_-_1136px)/2))]'

const STATS_T = {
  winner: 'Winner',
  totalPoints: 'Total points',
  totalLabel: 'pts',
  streaks: 'Streaks',
  maxStreak: 'Max streak',
  howWonTitle: 'How points were won',
  comparison: 'vs',
  serveEff: 'Serve efficiency',
  whileServing: 'serving',
  whileReceiving: 'receiving',
  history: 'Match history',
  newMatch: 'New match',
}

export default function MatchStatsOverlay({ match, session, onClose }) {
  const teams = useMemo(
    () => (session.teams || []).map(t => ({
      id:      t.id,
      name:    t.name,
      players: t.playerIds || [],
    })),
    [session.teams]
  )
  const players = session.players || []

  const info = (id) => describeTeam(teams.find(x => x.id === id), players)

  const t1Sets = (match.sets || []).filter(s => s.winner === 1).length
  const t2Sets = (match.sets || []).filter(s => s.winner === 2).length

  return (
    <div className="absolute inset-0 z-[100] bg-bg flex flex-col overflow-hidden">
      <div className={`flex-shrink-0 px-4 pt-1 pb-4 bg-bg ${BAR_PAD}`}>
        <button
          type="button"
          onClick={onClose}
          className="h-11 -ml-1.5 flex items-center gap-0.5 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
        >
          <ChevronLeft size={20} /> Matches
        </button>
        <h1 className="m-0 font-display font-normal text-[34px] leading-none text-text">{match.label || 'Result'}</h1>
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto px-4 pb-6 relative ${BAR_PAD}`}>
        {match.log && match.log.length > 0 ? (
          <Suspense fallback={STATS_LOADING}>
          <GameStats
            winner={match.winner}
            team1Id={match.team1}
            team2Id={match.team2}
            sets={(match.sets && match.sets.length > 0)
              ? match.sets
              : [{ s1: match.score1, s2: match.score2, winner: match.winner }]}
            t1Sets={(match.sets && match.sets.length > 0)
              ? t1Sets
              : (match.winner === match.team1 ? 1 : 0)}
            t2Sets={(match.sets && match.sets.length > 0)
              ? t2Sets
              : (match.winner === match.team2 ? 1 : 0)}
            log={match.log}
            teams={teams}
            players={players}
            t={k => STATS_T[k] || k}
          />
          </Suspense>
        ) : (
          <div className="flex flex-col gap-4 md:max-w-[480px]">
            {/* Final score: the result is the whole story of a manual match */}
            <div className="bg-surface rounded-[18px] px-4 py-2">
              {[
                { teamId: match.team1, score: match.score1 },
                { teamId: match.team2, score: match.score2 },
              ].map(({ teamId, score }, idx) => {
                const isWinner = match.winner === teamId
                const d = info(teamId)
                return (
                  <div key={teamId ?? idx} className={`flex items-center gap-3 py-3 ${idx === 0 ? 'border-b border-line' : ''}`}>
                    <div className="flex-1 min-w-0">
                      {isWinner && <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">Winner</div>}
                      <div className={`text-[16px] truncate ${isWinner ? 'font-bold text-text' : 'font-medium text-dim'}`}>{d.title}</div>
                      {d.subtitle && <div className="text-[13px] text-dim truncate">{d.subtitle}</div>}
                    </div>
                    <span className={`font-display text-[44px] leading-none shrink-0 ${isWinner ? 'text-accent' : 'text-dim'}`}>
                      {score}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="m-0 text-[15px] text-dim">
              Only the score was entered, so this match has no point-by-point stats.
            </p>
            <BigButton variant="soft" onClick={onClose}>Close</BigButton>
          </div>
        )}
      </div>
    </div>
  )
}
