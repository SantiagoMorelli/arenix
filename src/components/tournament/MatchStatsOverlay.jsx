import { useState } from 'react'
import { ChevronLeft, Clipboard, MoreHorizontal, Pencil } from 'lucide-react'
import { teamName, isDefaultTeamName } from '../../lib/tournament'
import GameStats from '../GameStats'
import { BigButton } from '../mixto/MixtoParts'
import MatchClipsButton from './MatchClipsButton'
import EditMatchModal from '../EditMatchModal'
import { buildMatchCoachExport } from '../../lib/matchStatsExport'
import { useToast } from '../../contexts/ToastContext'
import { normalizeErrorType } from '../stats/pointTypes'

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
  const { addToast } = useToast()

  const handleExport = () => {
    import('../../lib/matchStats').then(matchStats => {
       const t1Ids = tournament.teams.find(t => t.id === match.team1)?.players || []
       const t2Ids = tournament.teams.find(t => t.id === match.team2)?.players || []
       const allIds = [...t1Ids, ...t2Ids]
       const getPlayer = (id) => leaguePlayers.find(p => p.id === id) || { name: 'Unknown' }
       
       // Calculate basic stats for export
       const s1 = { playerPts: {}, playerErrors: {}, playerByType: {}, total: 0, totalErrors: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, byErrorType: {} }
       const s2 = { playerPts: {}, playerErrors: {}, playerByType: {}, total: 0, totalErrors: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, byErrorType: {} }
       
       match.log?.forEach(e => {
         const st = t1Ids.includes(e.scoringPlayerId) ? s1 : (t2Ids.includes(e.scoringPlayerId) ? s2 : null)
         if (st && e.scoringPlayerId) {
             st.total++
             st.playerPts[e.scoringPlayerId] = (st.playerPts[e.scoringPlayerId] || 0) + 1
             if (!st.playerByType[e.scoringPlayerId]) st.playerByType[e.scoringPlayerId] = {}
             st.playerByType[e.scoringPlayerId][e.pointType] = (st.playerByType[e.scoringPlayerId][e.pointType] || 0) + 1
             if (e.pointType === 'ace') st.aces++
             if (e.pointType === 'spike') st.spikes++
             if (e.pointType === 'block') st.blocks++
             if (e.pointType === 'tip') st.tips++
         }
         
         const errSt = t1Ids.includes(e.errorPlayerId) ? s1 : (t2Ids.includes(e.errorPlayerId) ? s2 : null)
         if (errSt && e.errorPlayerId) {
             errSt.totalErrors++
             errSt.playerErrors[e.errorPlayerId] = (errSt.playerErrors[e.errorPlayerId] || 0) + 1
             const sub = normalizeErrorType(e.errorType)
             errSt.byErrorType[sub] = (errSt.byErrorType[sub] || 0) + 1
         }
       })

       s1.serveWins = match.log?.filter(e => e.team === e.serverTeam && t1Ids.includes(e.serverPlayerId)).length || 0
       s2.serveWins = match.log?.filter(e => e.team === e.serverTeam && t2Ids.includes(e.serverPlayerId)).length || 0

       const text = buildMatchCoachExport(match, tournament, allIds, s1, s2, t1Ids, t2Ids, getPlayer, matchStats)
       navigator.clipboard.writeText(text).then(() => {
          addToast({
            id: `copy-${Date.now()}`,
            variant: 'success',
            title: 'Copied to clipboard',
            body: 'Paste into ChatGPT or Claude with a coaching prompt.',
          })
       }).catch(console.error)
    })
  }

  return (
    <div className="absolute inset-0 z-[100] bg-bg flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-4 pt-1 pb-3 bg-bg">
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
              title={`${teamName(tournament.teams, match.team1)} vs ${teamName(tournament.teams, match.team2)}`}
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
        <div className="text-[14px] font-medium text-dim truncate">{match.label || 'Result'}</div>
        <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text">Match details</h1>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 relative">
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
            onExport={handleExport}
            t={k => STATS_T[k] || k}
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center h-full gap-6">
            <div className="w-16 h-16 rounded-full bg-accent/15 text-accent flex items-center justify-center">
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
                const t = tournament.teams.find(x => x.id === teamId)
                const names = (t?.players || []).map(pid => {
                  const p = leaguePlayers.find(x => x.id === pid)
                  return p ? (p.displayName || p.nickname || p.name) : 'Unknown'
                }).join(' & ')
                const tName = teamName(tournament.teams, teamId)
                const showTeam = !isDefaultTeamName(tName)
                return (
                  <div key={teamId} className={`flex justify-between items-start ${idx === 0 ? 'mb-4' : ''}`}>
                    <div className="flex-1 min-w-0 pr-3">
                      <div className={`text-[16px] ${isWinner ? 'font-bold text-accent' : 'font-medium text-text'}`}>
                        {names || tName}
                      </div>
                      {names && showTeam && <div className="text-[13px] text-dim mt-0.5">{tName}</div>}
                    </div>
                    <span className={`font-display text-[40px] leading-none flex-shrink-0 ${isWinner ? 'text-accent' : 'text-dim'}`}>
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

      {editingMatch && (
        <EditMatchModal
          match={editingMatch}
          tournament={tournament}
          teams={tournament.teams}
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
