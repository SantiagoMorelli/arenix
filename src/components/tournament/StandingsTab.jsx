import { useState } from 'react'
import { calcGroupStandings, calcOverallStandings } from '../../lib/tournament'
import StandingsTable from './StandingsTable'
import KnockoutResults from './KnockoutResults'
import StandingsViewBar from './StandingsViewBar'
import SectionTitle from './SectionTitle'
import { Zap, Loader2, Clock } from 'lucide-react'
import TieBreakerControls from '../standings/TieBreakerControls'
import { useToast } from '../../contexts/ToastContext'

/** Admin button that moves the tournament to its next stage. */
function AdvanceButton({ onClick, ready, busy, label, busyLabel, waitLabel }) {
  const enabled = ready && !busy
  const Icon = busy ? Loader2 : ready ? Zap : Clock
  return (
    <button
      onClick={onClick}
      disabled={!enabled}
      className={`w-full h-12 rounded-xl text-[15px] font-semibold border-0 flex items-center justify-center gap-2 transition-colors ${
        enabled ? 'bg-accent text-white cursor-pointer hover:bg-accent/90' : 'bg-alt text-dim cursor-not-allowed'
      }`}
    >
      <Icon size={18} className={busy ? 'animate-spin' : ''} />
      {busy ? busyLabel : ready ? label : waitLabel}
    </button>
  )
}

export default function StandingsTab({
  tournament,
  onGenerateKnockout,
  onMatchClick,
  canManage,
  players,
  tbOptions,
  onTbOptionsChange,
  currentUserId,
  isAdmin,
  onRenameTeam,
  isGeneratingKnockout = false,
}) {
  const { showToast } = useToast()
  const [view, setView] = useState('short')
  const { phase, groups, teams, matches } = tournament
  const hasGroups = (groups || []).length > 0

  const allGroupMatchesPlayed = hasGroups && groups.every(g =>
    g.matches.every(m => m.played)
  )

  if (phase === 'setup' && !hasGroups && !(matches || []).length) {
    return (
      <div className="px-4 text-[13px] text-dim text-center py-10">
        Tournament hasn&apos;t started yet
      </div>
    )
  }

  const handleGenerateClick = () => {
    let hasTie = false;
    let tieDetails = [];

    if (hasGroups) {
      groups.forEach(g => {
        const st = calcGroupStandings(g, teams, players, tbOptions);
        const top3 = st.slice(0, 3);
        const hasUnresolved = top3.some(t => t._unresolvedTie && !t._resolvedExplicitly);
        if (hasUnresolved) {
          hasTie = true;
          tieDetails.push(g.name);
        }
      });
    } else {
      const rows = calcOverallStandings(teams, matches, players, tbOptions);
      const top3 = rows.slice(0, 3);
      const hasUnresolved = top3.some(t => t._unresolvedTie && !t._resolvedExplicitly);
      if (hasUnresolved) {
        hasTie = true;
      }
    }

    if (hasTie) {
      const title = hasGroups
        ? `Tie in: ${tieDetails.join(', ')}`
        : 'Exact tie detected'
      const body = 'Set a Tie-Breaker rule (Seed or Draw) and assign values to tied teams before generating.'
      showToast({ variant: 'info', title, body })
      return;
    }

    if (hasGroups) {
      onGenerateKnockout();
    } else {
      const rows = calcOverallStandings(teams, matches, players, tbOptions);
      onGenerateKnockout(rows);
    }
  }

  // Free-play / round-robin (no groups)
  if (!hasGroups) {
    const rows = calcOverallStandings(teams, matches, players, tbOptions)
    const allMatchesPlayed = matches && matches.length > 0 && matches.every(m => m.played)
    
    return (
      <div className="px-4">
        {isAdmin && (
          <TieBreakerControls teams={teams} players={players} value={tbOptions} onChange={onTbOptionsChange} accent="accent" />
        )}
        <StandingsViewBar view={view} onChange={setView} />
        <StandingsTable
          rows={rows}
          teams={teams}
          leaguePlayers={players}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onRenameTeam={onRenameTeam}
          view={view}
        />

        {/* Advance button — only for admins */}
        {(phase === 'freeplay' || phase === 'setup' || phase === 'group') && canManage && (matches || []).length > 0 && (
          <div className="mt-4 mb-6">
            <AdvanceButton
              onClick={handleGenerateClick}
              ready={allMatchesPlayed}
              busy={isGeneratingKnockout}
              label="Generate final (1st vs 2nd)"
              busyLabel="Generating final…"
              waitLabel="Finish all matches first"
            />
          </div>
        )}

        {/* Knockout results if final was generated */}
        {(phase === 'knockout' || phase === 'completed') && (
          <KnockoutResults tournament={tournament} onMatchClick={onMatchClick} players={players} />
        )}
      </div>
    )
  }

  // Group stage → show each group, then knockout below
  return (
    <div className="px-4">
      {isAdmin && (
        <TieBreakerControls teams={teams} players={players} value={tbOptions} onChange={onTbOptionsChange} accent="accent" />
      )}
      <StandingsViewBar view={view} onChange={setView} />

      {groups.map(group => {
        return (
          <div key={group.id} className="mb-6">
            <SectionTitle aside={isAdmin && tbOptions.tieBreakerMode !== 'id' ? `Tie-break: by ${tbOptions.tieBreakerMode}` : null}>
              {group.name}
            </SectionTitle>
            <StandingsTable
              rows={calcGroupStandings(group, teams, players, tbOptions)}
              teams={teams}
              leaguePlayers={players}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              onRenameTeam={onRenameTeam}
              view={view}
            />
          </div>
        )
      })}

      {/* Knockout results appear once the group stage is over */}
      {(phase === 'knockout' || phase === 'completed') && (
        <KnockoutResults tournament={tournament} onMatchClick={onMatchClick} players={players} />
      )}

      {/* Advance button — only for admins */}
      {phase === 'group' && canManage && (
        <div className="mt-2 mb-6">
          <AdvanceButton
            onClick={handleGenerateClick}
            ready={allGroupMatchesPlayed}
            busy={isGeneratingKnockout}
            label="Generate knockout"
            busyLabel="Generating knockout…"
            waitLabel="Finish all group matches first"
          />
        </div>
      )}
    </div>
  )
}
