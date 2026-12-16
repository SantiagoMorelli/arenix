import { Loader2, Zap } from 'lucide-react'
import { calcGroupStandings, calcOverallStandings } from '../../lib/tournament'
import { describeTeamById } from '../../lib/teamDisplay'
import { MarcadorTitle } from '../Marcador'
import { MarcadorTable, MarcadorMatch } from './MarcadorParts'

/**
 * Groups tab: every group once, with its full table and its matches under it.
 * A round robin without groups shows one table and all its matches. The
 * admin's "Generate knockout / final" button shows once every match is played.
 */
export default function MarcadorGroups({
  tournament,
  players = [],
  tbOptions,
  myTeamId = null,
  canScore = false,
  canManage = false,
  onStartMatch,
  onMatchClick,
  onAdvance,
  advancing = false,
}) {
  const teams  = tournament.teams || []
  const groups = tournament.groups || []
  const tb     = tbOptions || {}
  const done   = tournament.status === 'completed'
  const info   = id => describeTeamById(teams, id, players)

  const openMatch = m => {
    if (m.played) onMatchClick?.(m)
    else if (canScore && !done && m.team1 && m.team2) onStartMatch?.(m)
  }

  const matchList = matches => (
    <div className="flex flex-col gap-2 mt-3">
      {matches.filter(m => m.team1 && m.team2).map(m => (
        <MarcadorMatch key={m.id} match={m} info={info} myTeamId={myTeamId} onClick={openMatch} />
      ))}
    </div>
  )

  const groupsDone = groups.length > 0 && groups.every(g => (g.matches || []).every(m => m.played))
  const rrMatches  = tournament.matches || []
  const rrDone     = !groups.length && rrMatches.length > 0 && rrMatches.every(m => m.played)
  const canAdvance = canManage && onAdvance && !done &&
    (groups.length ? tournament.phase === 'group' && groupsDone
                   : ['freeplay', 'group', 'setup'].includes(tournament.phase) && rrDone)

  if (!groups.length && !rrMatches.length) {
    return <div className="px-4 py-10 text-center text-[15px] text-dim">The groups show up here once the tournament starts.</div>
  }

  return (
    <div className="flex flex-col">
      {canAdvance && (
        <div className="px-4 mb-6">
          <button
            type="button"
            onClick={onAdvance}
            disabled={advancing}
            className="w-full h-12 rounded-xl bg-accent text-white text-[15px] font-semibold border-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            {advancing ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
            {advancing ? 'Generating…' : groups.length ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
          </button>
        </div>
      )}

      {groups.length > 0 ? groups.map(g => (
        <section key={g.id} className="px-4 mb-8">
          <MarcadorTitle aside="Top 2 go through">{g.name}</MarcadorTitle>
          <MarcadorTable
            rows={calcGroupStandings(g, teams, players, tb)}
            teams={teams}
            players={players}
            myTeamId={myTeamId}
            cutAfter={2}
          />
          {matchList(g.matches || [])}
        </section>
      )) : (
        <section className="px-4 mb-8">
          <MarcadorTitle aside="Top 2 play the final">Standings</MarcadorTitle>
          <MarcadorTable
            rows={calcOverallStandings(teams, rrMatches, players, tb)}
            teams={teams}
            players={players}
            myTeamId={myTeamId}
            cutAfter={2}
          />
          {matchList(rrMatches)}
        </section>
      )}
    </div>
  )
}
