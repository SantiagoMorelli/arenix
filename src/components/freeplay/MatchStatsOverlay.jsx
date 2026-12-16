import { useMemo } from 'react'
import { ChevronLeft, Clipboard } from 'lucide-react'
import GameStats from '../GameStats'
import { BigButton } from '../mixto/MixtoParts'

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

  const teamName = (id) => teams.find(x => x.id === id)?.name || '?'
  const teamPlayerNames = (teamId) => {
    const t = teams.find(x => x.id === teamId)
    if (!t) return ''
    return t.players
      .map(pid => players.find(p => p.id === pid)?.name)
      .filter(Boolean)
      .join(' · ')
  }

  const t1Sets = (match.sets || []).filter(s => s.winner === 1).length
  const t2Sets = (match.sets || []).filter(s => s.winner === 2).length

  return (
    <div className="absolute inset-0 z-[100] bg-bg flex flex-col overflow-hidden">
      <div className={`flex-shrink-0 px-4 pt-1 pb-3 bg-bg ${BAR_PAD}`}>
        <div className="flex items-center justify-between h-11">
          <button
            onClick={onClose}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text flex-shrink-0"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
        </div>
        <div className="text-[14px] font-medium text-free truncate">{match.label || 'Result'}</div>
        <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text lg:text-[34px]">Match details</h1>
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto px-4 pb-6 relative ${BAR_PAD}`}>
        {match.log && match.log.length > 0 ? (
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
        ) : (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center h-full gap-6">
            <div className="w-16 h-16 rounded-full bg-free/15 text-free flex items-center justify-center">
              <Clipboard size={28} />
            </div>
            <div>
              <div className="text-[22px] font-bold text-text mb-1">Manual result</div>
              <div className="text-[15px] text-dim">No detailed stats were recorded for this match.</div>
            </div>

            <div className="bg-surface rounded-[18px] p-5 w-full max-w-[320px] text-left">
              {[
                { teamId: match.team1, score: match.score1 },
                { teamId: match.team2, score: match.score2 },
              ].map(({ teamId, score }, idx) => {
                const isWinner = match.winner === teamId
                const names = teamPlayerNames(teamId)
                return (
                  <div key={teamId} className={`flex justify-between items-start ${idx === 0 ? 'mb-4' : ''}`}>
                    <div className="flex-1 min-w-0 pr-3">
                      <div className={`text-[16px] ${isWinner ? 'font-bold text-free' : 'font-medium text-text'}`}>
                        {teamName(teamId)}
                      </div>
                      {names && <div className="text-[13px] text-dim mt-0.5">{names}</div>}
                    </div>
                    <span className={`font-display text-[40px] leading-none flex-shrink-0 ${isWinner ? 'text-free' : 'text-dim'}`}>
                      {score}
                    </span>
                  </div>
                )
              })}
            </div>

            <BigButton variant="soft" className="max-w-[320px]" onClick={onClose}>
              Close
            </BigButton>
          </div>
        )}
      </div>
    </div>
  )
}
