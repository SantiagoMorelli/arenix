import { useState } from 'react'
import { calcGroupStandings, calcOverallStandings, findUnresolvedTies } from '../../lib/tournament'
import StandingsTable from './StandingsTable'
import StandingsViewBar from './StandingsViewBar'
import { MarcadorTitle, MarcadorEmpty } from '../Marcador'
import { useToast } from '../../contexts/ToastContext'

/**
 * Admin button that moves the tournament to its next stage. Ready: orange,
 * on top of the tables. Not ready: a grey line under them that says why.
 */
function AdvanceButton({ onClick, ready, busy, label, busyLabel, waitLabel }) {
  const enabled = ready && !busy
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!enabled}
      className={`w-full h-12 rounded-[14px] text-[16px] font-bold border-0 transition-opacity ${
        ready ? 'bg-accent text-on-accent cursor-pointer disabled:opacity-70' : 'bg-surface text-dim cursor-not-allowed'
      }`}
    >
      {busy ? busyLabel : ready ? label : waitLabel}
    </button>
  )
}

/**
 * Standings column of the laptop layout, in the Marcador style: every
 * group's table once (or one table for a round robin), Short / Full, and the
 * admin's "Generate knockout / final". The knockout itself is in the
 * matches column next to it. Players can rename their team from here.
 */
export default function StandingsTab({
  tournament,
  onGenerateKnockout,
  // eslint-disable-next-line no-unused-vars -- kept for callers; the knockout shows in the matches column
  onMatchClick,
  canManage,
  players,
  tbOptions,
  currentUserId,
  isAdmin,
  onRenameTeam,
  isGeneratingKnockout = false,
}) {
  const { showToast } = useToast()
  const [view, setView] = useState('short')
  const { phase, groups, teams, matches } = tournament
  const hasGroups = (groups || []).length > 0
  const tb = tbOptions || {}

  if (phase === 'setup' && !hasGroups && !(matches || []).length) {
    return (
      <div className="px-4">
        <MarcadorEmpty title="Not started yet" text="The standings show up here once the tournament starts." />
      </div>
    )
  }

  const handleGenerateClick = () => {
    const { hasTie, groupNames } = findUnresolvedTies(tournament, players, tbOptions)
    if (hasTie) {
      showToast({
        variant: 'info',
        title: hasGroups ? `Tie in: ${groupNames.join(', ')}` : 'Exact tie detected',
        body: 'Set the tie-break rule in the ⋯ menu (Seed or Draw) and give values to the tied teams first.',
      })
      return
    }
    if (hasGroups) onGenerateKnockout()
    else onGenerateKnockout(calcOverallStandings(teams, matches, players, tbOptions))
  }

  // Admin's next-stage button
  const showAdvance = canManage && (hasGroups
    ? phase === 'group'
    : (phase === 'freeplay' || phase === 'setup' || phase === 'group') && (matches || []).length > 0)
  const ready = hasGroups
    ? groups.every(g => (g.matches || []).every(m => m.played))
    : (matches || []).length > 0 && matches.every(m => m.played)
  const advance = showAdvance && (
    <AdvanceButton
      onClick={handleGenerateClick}
      ready={ready}
      busy={isGeneratingKnockout}
      label={hasGroups ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
      busyLabel="Generating…"
      waitLabel={hasGroups ? 'Knockout: finish all group matches first' : 'Final: finish all matches first'}
    />
  )

  const tieNote = isAdmin && tb.tieBreakerMode && tb.tieBreakerMode !== 'id' ? ` · Tie-break: ${tb.tieBreakerMode}` : ''
  const table = rows => (
    <StandingsTable
      rows={rows}
      teams={teams}
      leaguePlayers={players}
      currentUserId={currentUserId}
      isAdmin={isAdmin}
      onRenameTeam={onRenameTeam}
      view={view}
    />
  )

  return (
    <div className="px-4 flex flex-col">
      {advance && ready && <div className="mb-6">{advance}</div>}

      <StandingsViewBar view={view} onChange={setView} />

      {hasGroups ? groups.map(group => (
        <section key={group.id} className="mb-6">
          <MarcadorTitle aside={`Top 2 go through${tieNote}`}>{group.name}</MarcadorTitle>
          {table(calcGroupStandings(group, teams, players, tb))}
        </section>
      )) : (
        <section className="mb-6">
          <MarcadorTitle aside={`Top 2 play the final${tieNote}`}>Standings</MarcadorTitle>
          {table(calcOverallStandings(teams, matches, players, tb))}
        </section>
      )}

      {advance && !ready && <div className="mb-6">{advance}</div>}
    </div>
  )
}
