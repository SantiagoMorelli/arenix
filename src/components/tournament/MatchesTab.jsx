import { useState } from 'react'
import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'
import SegmentedTabs from './SegmentedTabs'
import SectionTitle from './SectionTitle'

export default function MatchesTab({ tournament, onStartMatch, onMatchClick, canScore, players = [], initialSubTab, myTeamId = null }) {
  const { groups = [], knockout = null, phase } = tournament
  const hasGroups = groups.length > 0

  const groupTabs = hasGroups ? groups.map(g => ({ id: `g_${g.id}`, label: g.name })) : []
  const koTab = knockout ? [{ id: 'knockout', label: 'Knockout' }] : []
  // If it's a round robin, we still want a tab for the main matches if there's also a knockout
  const rrTab = (!hasGroups && tournament.matches?.length > 0) ? [{ id: 'all', label: 'Round Robin' }] : []
  
  const allTabs = [...groupTabs, ...rrTab, ...koTab]

  const [activeSubTab, setActiveSubTab] = useState(() => {
    if (initialSubTab && allTabs.some(t => t.id === initialSubTab)) return initialSubTab
    if ((phase === 'knockout' || phase === 'completed') && knockout) return 'knockout'
    if (!hasGroups && !knockout) return 'all'
    return allTabs[0]?.id || 'all'
  })

  let matchesToDisplay = []

  if (activeSubTab === 'knockout') {
    matchesToDisplay = (knockout?.rounds || []).flatMap(r =>
      r.matches.map(m => ({ ...m, label: roundLabel(r.id) }))
    )
  } else if (!hasGroups && activeSubTab === 'all') {
    matchesToDisplay = (tournament.matches || []).map((m, i) => ({ ...m, label: `Match ${i + 1}` }))
  } else {
    const groupId = activeSubTab.replace('g_', '')
    const group = groups.find(g => g.id === groupId)
    matchesToDisplay = group ? group.matches.map((m, i) => ({ ...m, label: m.label || `Match ${i + 1}` })) : []
  }

  // Once the tournament is closed, a match nobody played (often the 3rd-place
  // match) isn't "up next" any more: list it as not played, with no Start.
  const closed    = tournament.status === 'completed'
  const pending   = matchesToDisplay.filter(m => !m.played && m.team1 && m.team2)
  const completed = matchesToDisplay.filter(m => m.played)

  return (
    <div className="px-4">
      {allTabs.length > 1 && (
        <SegmentedTabs size="sub" className="mb-4" items={allTabs} active={activeSubTab} onChange={setActiveSubTab} />
      )}

      {/* To play — the first one is marked "Up next" */}
      {pending.length > 0 && (
        <div className="mb-6">
          <SectionTitle aside={pending.length}>{closed ? 'Not played' : 'To play'}</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {pending.map((m, i) => (
              <MatchCard
                key={m.id}
                match={m}
                label={m.label}
                teams={tournament.teams}
                players={players}
                myTeamId={myTeamId}
                closed={closed}
                upNext={i === 0}
                onStart={canScore && !closed ? onStartMatch : undefined}
              />
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {completed.length > 0 && (
        <div>
          <SectionTitle aside={completed.length}>Results</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {completed.map(m => (
              <MatchCard
                key={m.id}
                match={m}
                label={m.label}
                teams={tournament.teams}
                players={players}
                myTeamId={myTeamId}
                onClick={onMatchClick}
              />
            ))}
          </div>
        </div>
      )}

      {!pending.length && !completed.length && (
        <div className="text-[13px] text-dim text-center py-10">No matches yet</div>
      )}
    </div>
  )
}
