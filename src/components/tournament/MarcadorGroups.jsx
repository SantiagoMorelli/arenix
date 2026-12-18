import { useState } from 'react'
import { calcGroupStandings, calcOverallStandings } from '../../lib/tournament'
import { MarcadorTitle, MarcadorEmpty } from '../Marcador'
import { MarcadorTable } from './MarcadorParts'
import StandingsViewBar, { StandingsKey } from './StandingsViewBar'

/**
 * Groups tab: every group's table once (no matches; those are in the Matches
 * tab). One control above them, "All stats", opens every column and a
 * legend under the tables; "Fewer stats" goes back to W and L. A round robin without groups
 * shows one table. For the admin: "Generate knockout / final" in orange on
 * top once every match is played; until then a quiet line under the tables
 * says how many matches are left.
 */
export default function MarcadorGroups({
  tournament,
  players = [],
  tbOptions,
  myTeamId = null,
  canManage = false,
  onAdvance,
  advancing = false,
  view: viewProp,
  onViewChange,
}) {
  // short / full; the page can hold it so it stays put across tab switches.
  const [localView, setLocalView] = useState('short')
  const view = viewProp ?? localView
  const setView = onViewChange ?? setLocalView
  const teams  = tournament.teams || []
  const groups = tournament.groups || []
  const tb     = tbOptions || {}
  const done   = tournament.status === 'completed'

  const rrMatches = tournament.matches || []
  const stageMatches = groups.length ? groups.flatMap(g => g.matches || []) : rrMatches
  const left = stageMatches.filter(m => !m.played).length
  const inStage = !done && (groups.length
    ? tournament.phase === 'group'
    : ['freeplay', 'group', 'setup'].includes(tournament.phase))
  const showAdvance = canManage && onAdvance && inStage && (groups.length > 0 || rrMatches.length > 0)
  const canAdvance = showAdvance && left === 0

  if (!groups.length && !rrMatches.length) {
    return (
      <div className="px-4 mb-6">
        <MarcadorEmpty title="No groups yet" text="They show up here once the tournament starts." />
      </div>
    )
  }

  // The orange place numbers are the teams that go through.
  const cutNote = inStage ? 'Top 2 go through' : 'Top 2 went through'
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
            className="w-full h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            {advancing ? 'Generating…' : groups.length ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
          </button>
        </div>
      )}

      <div className="px-4">
        <StandingsViewBar view={view} onChange={setView} />
      </div>

      {groups.length > 0 ? groups.map(g => (
        <section key={g.id} className="px-4 mb-6">
          <MarcadorTitle aside={cutNote}>{g.name}</MarcadorTitle>
          {table(calcGroupStandings(g, teams, players, tb))}
        </section>
      )) : (
        <section className="px-4 mb-6">
          <MarcadorTitle aside={inStage ? 'Top 2 play the final' : 'Top 2 played the final'}>Standings</MarcadorTitle>
          {table(calcOverallStandings(teams, rrMatches, players, tb))}
        </section>
      )}

      <StandingsKey view={view} cutNote mine={!!myTeamId && teams.some(t => t.id === myTeamId)} className="px-4 -mt-3 mb-6" />

      {showAdvance && !canAdvance && (
        <div className="px-4 mb-6 text-[14px] text-dim">
          {groups.length ? 'Knockout' : 'Final'}: {left} {left === 1 ? 'match' : 'matches'} left to play
        </div>
      )}
    </div>
  )
}
