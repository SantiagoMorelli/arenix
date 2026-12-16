import { useState } from 'react'
import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'
import { MarcadorTitle, MarcadorPills, MarcadorEmpty } from '../Marcador'

/**
 * Matches column of the laptop layout, in the Marcador style (same look as
 * the phone's Matches tab): pills pick one group, the round robin or the
 * knockout; the matches show as scoreboards in playing order, the next one
 * to play marked "Up next". A played match opens its details; for scorers an
 * unplayed one opens the start sheet.
 *   initialSubTab: 'g_<groupId>' | 'all' | 'knockout' — part to open on
 */
export default function MatchesTab({ tournament, onStartMatch, onMatchClick, canScore, players = [], initialSubTab, myTeamId = null }) {
  const { groups = [], knockout = null, phase } = tournament
  const hasGroups = groups.length > 0
  const closed = tournament.status === 'completed'
  const rounds = (knockout?.rounds || []).filter(r => (r.matches || []).length)

  const groupTabs = hasGroups ? groups.map(g => ({ id: `g_${g.id}`, label: g.name })) : []
  const koTab = knockout ? [{ id: 'knockout', label: 'Knockout' }] : []
  const rrTab = (!hasGroups && tournament.matches?.length > 0) ? [{ id: 'all', label: 'Round robin' }] : []
  const allTabs = [...koTab, ...groupTabs, ...rrTab]

  const myGroupTab = hasGroups && myTeamId
    ? groupTabs.find(t => (groups.find(g => `g_${g.id}` === t.id)?.teamIds || []).includes(myTeamId))?.id
    : undefined

  const [activeSubTab, setActiveSubTab] = useState(() => {
    if (initialSubTab && allTabs.some(t => t.id === initialSubTab)) return initialSubTab
    if ((phase === 'knockout' || phase === 'completed') && knockout) return 'knockout'
    if (!hasGroups && !knockout) return 'all'
    return myGroupTab || groupTabs[0]?.id || allTabs[0]?.id || 'all'
  })

  const startable = canScore && !closed ? onStartMatch : undefined

  // One list of scoreboards; the first match still to play is "Up next".
  const list = (matches, { label } = {}) => {
    const firstPending = matches.find(m => !m.played && m.team1 && m.team2)?.id
    return (
      <div className="flex flex-col gap-2">
        {matches.map(m => (
          <MatchCard
            key={m.id}
            match={m}
            label={label}
            teams={tournament.teams}
            players={players}
            myTeamId={myTeamId}
            closed={closed}
            upNext={m.id === firstPending}
            onStart={startable}
            onClick={onMatchClick}
          />
        ))}
      </div>
    )
  }

  const playedOf = ms => `${ms.filter(m => m.played).length} of ${ms.length} played`

  let body = null
  if (activeSubTab === 'knockout') {
    body = rounds.length ? rounds.map(r => {
      const unplayed = closed && r.matches.every(m => !m.played)
      return (
        <section key={r.id} className="mb-6">
          <MarcadorTitle>{roundLabel(r.id)}</MarcadorTitle>
          {unplayed ? <div className="text-[15px] text-dim">Not played</div> : list(r.matches)}
        </section>
      )
    }) : null
  } else if (!hasGroups && activeSubTab === 'all') {
    const ms = tournament.matches || []
    if (ms.length) {
      body = (
        <section className="mb-6">
          <MarcadorTitle aside={playedOf(ms)}>Matches</MarcadorTitle>
          {list(ms)}
        </section>
      )
    }
  } else {
    const group = groups.find(g => `g_${g.id}` === activeSubTab)
    const ms = (group?.matches || []).filter(m => m.team1 && m.team2)
    if (group && ms.length) {
      body = (
        <section className="mb-6">
          <MarcadorTitle aside={playedOf(ms)}>{group.name}</MarcadorTitle>
          {list(ms)}
        </section>
      )
    }
  }

  return (
    <div className="px-4 flex flex-col">
      {allTabs.length > 1 && (
        <MarcadorPills items={allTabs} active={activeSubTab} onChange={setActiveSubTab} className="mb-4" />
      )}
      {body || <MarcadorEmpty title="No matches yet" text="The matches show up here once the tournament starts." />}
    </div>
  )
}
