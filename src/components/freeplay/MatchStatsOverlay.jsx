import { useMemo } from 'react'
import { ChevronLeft, Clipboard } from 'lucide-react'
import GameStats from '../GameStats'
import { BigButton } from '../mixto/MixtoParts'
import { buildMatchCoachExport } from '../../lib/matchStatsExport'
import { useToast } from '../../contexts/ToastContext'
import { normalizeErrorType } from '../stats/pointTypes'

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
  const { addToast } = useToast()

  const handleExport = () => {
    import('../../lib/matchStats').then(matchStats => {
      const mappedTeams = (session.teams || []).map(t => ({ id: t.id, players: t.playerIds || [] }))
      const t1Ids = mappedTeams.find(t => t.id === match.team1)?.players || []
      const t2Ids = mappedTeams.find(t => t.id === match.team2)?.players || []
      const allIds = [...t1Ids, ...t2Ids]
      const getPlayer = id => (session.players || []).find(p => p.id === id) || { name: 'Unknown' }

      const s1 = { playerPts: {}, playerErrors: {}, playerByType: {}, total: 0, totalErrors: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, byErrorType: {} }
      const s2 = { playerPts: {}, playerErrors: {}, playerByType: {}, total: 0, totalErrors: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, byErrorType: {} }

      match.log?.forEach(e => {
        const st = t1Ids.includes(e.scoringPlayerId) ? s1 : (t2Ids.includes(e.scoringPlayerId) ? s2 : null)
        if (st && e.scoringPlayerId) {
          st.total++
          st.playerPts[e.scoringPlayerId] = (st.playerPts[e.scoringPlayerId] || 0) + 1
          if (!st.playerByType[e.scoringPlayerId]) st.playerByType[e.scoringPlayerId] = {}
          st.playerByType[e.scoringPlayerId][e.pointType] = (st.playerByType[e.scoringPlayerId][e.pointType] || 0) + 1
          if (e.pointType === 'ace')   st.aces++
          if (e.pointType === 'spike') st.spikes++
          if (e.pointType === 'block') st.blocks++
          if (e.pointType === 'tip')   st.tips++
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

      const text = buildMatchCoachExport(match, { name: session.name }, allIds, s1, s2, t1Ids, t2Ids, getPlayer, matchStats)
      navigator.clipboard.writeText(text).then(() => {
        addToast({ id: `copy-${Date.now()}`, variant: 'success', title: 'Copied to clipboard', body: 'Paste into ChatGPT or Claude with a coaching prompt.' })
      }).catch(console.error)
    })
  }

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
      <div className="flex-shrink-0 px-4 pt-1 pb-3 bg-bg">
        <div className="flex items-center justify-between h-11">
          <button
            onClick={onClose}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text flex-shrink-0"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
          <div className="flex items-center gap-1">
            {match.log && match.log.length > 0 && (
              <button
                onClick={handleExport}
                aria-label="Copy match stats for AI coach"
                className="h-9 px-3.5 -mr-1 flex items-center gap-1.5 text-[14px] font-semibold text-free bg-free/15 rounded-full cursor-pointer border-0 flex-shrink-0"
              >
                <Clipboard size={15} />
                Copy for AI
              </button>
            )}
          </div>
        </div>
        <div className="text-[14px] font-medium text-free truncate">{match.label || 'Result'}</div>
        <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text">Match details</h1>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 relative">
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
            onExport={handleExport}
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
