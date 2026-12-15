import { useState } from 'react'
import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'

export default function MatchesTab({ tournament, onStartMatch, onMatchClick, canScore, players = [], initialSubTab }) {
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
  let displayTitle = ''

  if (activeSubTab === 'knockout') {
    matchesToDisplay = (knockout?.rounds || []).flatMap(r =>
      r.matches.map(m => ({ ...m, label: roundLabel(r.id) }))
    )
    displayTitle = 'Knockout Matches'
  } else if (!hasGroups && activeSubTab === 'all') {
    matchesToDisplay = (tournament.matches || []).map((m, i) => ({ ...m, label: `Match ${i + 1}` }))
    displayTitle = 'Round Robin Matches'
  } else {
    const groupId = activeSubTab.replace('g_', '')
    const group = groups.find(g => g.id === groupId)
    matchesToDisplay = group ? group.matches.map(m => ({ ...m, label: group.name })) : []
    displayTitle = group ? `${group.name} (Matches)` : ''
  }

  const pending   = matchesToDisplay.filter(m => !m.played && m.team1 && m.team2)
  const completed = matchesToDisplay.filter(m => m.played)

  return (
    <div className="px-4">
      {allTabs.length > 1 && (
        <div className="mb-4 overflow-x-auto pb-1 no-scrollbar">
          <div className="flex gap-2 min-w-max">
            {allTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`
                  px-4 py-2 rounded-xl text-[12px] font-bold cursor-pointer transition-all border-2
                  ${activeSubTab === tab.id
                    ? 'bg-accent/10 border-accent text-accent'
                    : 'bg-surface border-line text-dim'}
                `}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {displayTitle && (
        <div className="font-display text-[22px] text-accent tracking-[2px] mb-4">
          {displayTitle}
        </div>
      )}

      {/* Pending */}
      {pending.length > 0 && (
        <div className="mb-4">
          <div className="text-[11px] font-bold text-accent uppercase tracking-wide mb-2">
            Pending ({pending.length})
          </div>
          <div className="flex flex-col gap-2.5">
            {pending.map(m => (
              <MatchCard
                key={m.id}
                match={m}
                label={m.label}
                teams={tournament.teams}
                players={players}
                onStart={canScore ? onStartMatch : undefined}
              />
            ))}
          </div>
        </div>
      )}

      {/* Completed */}
      {completed.length > 0 && (
        <div>
          <div className="text-[11px] font-bold text-success uppercase tracking-wide mb-2">
            Completed ({completed.length})
          </div>
          <div className="flex flex-col gap-2.5">
            {completed.map(m => (
              <MatchCard
                key={m.id}
                match={m}
                label={m.label}
                teams={tournament.teams}
                players={players}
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
