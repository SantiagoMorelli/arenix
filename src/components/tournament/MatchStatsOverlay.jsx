import { useState } from 'react'
import { ChevronLeft, MoreHorizontal, Pencil } from 'lucide-react'
import { teamText, describeTeamById } from '../../lib/teamDisplay'
import TeamName from '../TeamName'
import GameStats from '../GameStats'
import MatchClipsButton from './MatchClipsButton'
import { playersOfMatch } from '../../lib/clipPlayers'
import EditMatchModal from '../EditMatchModal'

// Static translation dict for GameStats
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

export default function MatchStatsOverlay({ match, tournament, leaguePlayers, isAdmin, leagueId, tournamentId, navigate, onClose, onSaved, scoringLevel = 3, drive = null }) {
  const [showMenu, setShowMenu] = useState(false)
  const [editingMatch, setEditingMatch] = useState(null)

  return (
    <div className="absolute inset-0 z-[100] bg-bg flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-4 pt-1 pb-3 bg-bg md:px-[max(1rem,calc((100%-728px)/2))] lg:px-[max(2rem,calc((100%-880px)/2))] lg:pt-4">
        <div className="flex items-center justify-between h-11">
          <button
            onClick={() => { onClose(); setShowMenu(false) }}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text flex-shrink-0"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
          <div className="flex items-center gap-1">
            <MatchClipsButton
              match={match}
              drive={drive}
              variant="icon"
              tournament={tournament}
              leaguePlayers={leaguePlayers}
              players={playersOfMatch(tournament, leaguePlayers, match)}
              title={`${teamText(tournament.teams, match.team1, leaguePlayers)} vs ${teamText(tournament.teams, match.team2, leaguePlayers)}`}
            />
            {isAdmin && (
              <div className="relative flex-shrink-0">
                <button
                  onClick={() => setShowMenu(v => !v)}
                  aria-label="Match menu"
                  className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full text-text cursor-pointer bg-transparent border-0"
                >
                  <MoreHorizontal size={22} />
                </button>
                {showMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                    <div className="absolute right-0 top-10 z-50 bg-surface rounded-[18px] shadow-lg overflow-hidden min-w-[180px]">
                      <button
                        onClick={() => { setShowMenu(false); setEditingMatch(match) }}
                        className="w-full px-4 py-3 text-left text-[15px] font-medium text-text hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3"
                      >
                        <Pencil size={17} /> Edit match
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
          {[tournament?.name, match.label].filter(Boolean).join(' · ') || 'Result'}
        </div>
        <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">Match details</h1>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 relative md:px-[max(1rem,calc((100%-728px)/2))] lg:px-[max(2rem,calc((100%-880px)/2))]">
        {match.log && match.log.length > 0 ? (
          <GameStats
            winner={match.winner}
            team1Id={match.team1}
            team2Id={match.team2}
            sets={match.sets || [{ s1: match.score1, s2: match.score2, winner: match.winner }]}
            t1Sets={match.sets ? match.sets.filter(s => s.winner === 1).length : (match.winner === match.team1 ? 1 : 0)}
            t2Sets={match.sets ? match.sets.filter(s => s.winner === 2).length : (match.winner === match.team2 ? 1 : 0)}
            log={match.log}
            teams={tournament.teams}
            players={leaguePlayers}
            scoringLevel={scoringLevel}
            t={k => STATS_T[k] || k}
          />
        ) : (
          <div className="flex flex-col gap-4 pt-2">
            <div className="bg-surface rounded-[18px] px-4 py-2">
              {[
                { teamId: match.team1, score: match.score1 },
                { teamId: match.team2, score: match.score2 },
              ].map(({ teamId, score }, idx) => {
                const isWinner = match.winner === teamId
                return (
                  <div key={teamId} className={`flex items-center gap-3 py-2.5 ${idx === 0 ? 'border-b border-line' : ''}`}>
                    <TeamName
                      info={describeTeamById(tournament.teams, teamId, leaguePlayers)}
                      className="flex-1 min-w-0"
                      titleClassName={`text-[17px] ${isWinner ? 'font-bold text-accent' : 'font-semibold text-text'}`}
                      subtitleClassName="text-[13px] text-dim"
                    />
                    <span className={`font-display text-[44px] leading-none shrink-0 ${isWinner ? 'text-accent' : 'text-dim'}`}>
                      {score}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="text-[15px] text-dim text-center">Only the score was entered for this match, so there are no point-by-point stats.</div>
          </div>
        )}
      </div>

      {editingMatch && (
        <EditMatchModal
          match={editingMatch}
          tournament={tournament}
          teams={tournament.teams}
          players={leaguePlayers}
          leagueId={leagueId}
          tournamentId={tournamentId}
          navigate={navigate}
          onSave={() => {
            setEditingMatch(null)
            onSaved?.()
            onClose()
          }}
          onClose={() => setEditingMatch(null)}
        />
      )}
    </div>
  )
}
