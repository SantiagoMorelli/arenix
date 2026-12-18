import { useState } from 'react'
import { calcGroupStandings, calcOverallStandings, findUnresolvedTies } from '../../lib/tournament'
import StandingsTable from './StandingsTable'
import StandingsViewBar, { StandingsKey } from './StandingsViewBar'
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
 * group's table once (or one table for a round robin), All stats / Fewer
 * stats, and the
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
  view: viewProp,
  onViewChange,
}) {
  const { showToast } = useToast()
  const [localView, setLocalView] = useState('short')
  const view = viewProp ?? localView
  const setView = onViewChange ?? setLocalView
  const { phase, groups, teams, matches } = tournament
  const hasGroups = (groups || []).length > 0
  const tb = tbOptions || {}
  // Whether the viewer has a team here (StandingsTable shades its row)
  const mine = !!currentUserId && (teams || []).some(t => (t.players || []).some(pid =>
    players?.find(pl => pl.id === pid)?.userId === currentUserId))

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
        body: 'Open ⋯ › Tie-break rule, pick Seed or Draw and number the tied teams.',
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
  const left = (hasGroups ? groups.flatMap(g => g.matches || []) : (matches || [])).filter(m => !m.played).length
  const leftText = `${left} ${left === 1 ? 'match' : 'matches'} left`
  const advance = showAdvance && (
    <AdvanceButton
      onClick={handleGenerateClick}
      ready={ready}
      busy={isGeneratingKnockout}
      label={hasGroups ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
      busyLabel="Generating…"
      waitLabel={hasGroups ? `Knockout · ${leftText}` : `Final · ${leftText}`}
    />
  )

  const pastStage = phase === 'knockout' || tournament.status === 'completed'
  const cutNote = pastStage ? 'Top 2 went through' : 'Top 2 go through'
  const tieNote = isAdmin && tb.tieBreakerMode && tb.tieBreakerMode !== 'id' ? ` · Tie-break: ${tb.tieBreakerMode}` : ''
  const table = (rows, first) => (
    <StandingsTable
      rows={rows}
      teams={teams}
      leaguePlayers={players}
      currentUserId={currentUserId}
      isAdmin={isAdmin}
      onRenameTeam={onRenameTeam}
      view={view}
      renameHint={first}
    />
  )

  return (
    <div className="px-4 flex flex-col">
      {advance && ready && <div className="mb-6">{advance}</div>}

      <StandingsViewBar view={view} onChange={setView} />

      {hasGroups ? groups.map((group, i) => (
        <section key={group.id} className="mb-6">
          <MarcadorTitle aside={`${cutNote}${tieNote}`}>{group.name}</MarcadorTitle>
          {table(calcGroupStandings(group, teams, players, tb), i === 0)}
        </section>
      )) : (
        <section className="mb-6">
          <MarcadorTitle aside={`${pastStage ? 'Top 2 played the final' : 'Top 2 play the final'}${tieNote}`}>Standings</MarcadorTitle>
          {table(calcOverallStandings(teams, matches, players, tb), true)}
        </section>
      )}

      <StandingsKey view={view} cutNote mine={mine} className="-mt-3 mb-6" />

      {advance && !ready && <div className="mb-6">{advance}</div>}
    </div>
  )
}
