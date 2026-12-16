import { useState } from 'react'
import { Loader2, Zap } from 'lucide-react'
import { calcGroupStandings, calcOverallStandings } from '../../lib/tournament'
import { MarcadorTitle } from '../Marcador'
import { MarcadorTable } from './MarcadorParts'
import StandingsViewBar from './StandingsViewBar'

/**
 * Groups tab: every group's table once (no matches; those are in the Matches
 * tab). Short shows W and L, Full every column. A round robin without groups
 * shows one table. The admin's "Generate knockout / final" button shows once
 * every match is played.
 */
export default function MarcadorGroups({
  tournament,
  players = [],
  tbOptions,
  myTeamId = null,
  canManage = false,
  onAdvance,
  advancing = false,
}) {
  const [view, setView] = useState('short')
  const teams  = tournament.teams || []
  const groups = tournament.groups || []
  const tb     = tbOptions || {}
  const done   = tournament.status === 'completed'

  const groupsDone = groups.length > 0 && groups.every(g => (g.matches || []).every(m => m.played))
  const rrMatches  = tournament.matches || []
  const rrDone     = !groups.length && rrMatches.length > 0 && rrMatches.every(m => m.played)
  const canAdvance = canManage && onAdvance && !done &&
    (groups.length ? tournament.phase === 'group' && groupsDone
                   : ['freeplay', 'group', 'setup'].includes(tournament.phase) && rrDone)

  if (!groups.length && !rrMatches.length) {
    return <div className="px-4 py-10 text-center text-[15px] text-dim">The groups show up here once the tournament starts.</div>
  }

  const table = rows => (
    <MarcadorTable rows={rows} teams={teams} players={players} myTeamId={myTeamId} cutAfter={2} view={view} />
  )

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

      <div className="px-4">
        <StandingsViewBar view={view} onChange={setView} />
      </div>

      {groups.length > 0 ? groups.map(g => (
        <section key={g.id} className="px-4 mb-6">
          <MarcadorTitle aside="Top 2 go through">{g.name}</MarcadorTitle>
          {table(calcGroupStandings(g, teams, players, tb))}
        </section>
      )) : (
        <section className="px-4 mb-6">
          <MarcadorTitle aside="Top 2 play the final">Standings</MarcadorTitle>
          {table(calcOverallStandings(teams, rrMatches, players, tb))}
        </section>
      )}
    </div>
  )
}
