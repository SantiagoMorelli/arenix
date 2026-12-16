import { useState } from 'react'
import { roundLabel } from '../../lib/tournament'
import { MarcadorTitle, MarcadorPills, MarcadorEmpty } from '../Marcador'
import { MatchList } from './MatchCard'

/**
 * Matches tab: the tournament's matches as scoreboards, one part at a time.
 * Pills on top pick the knockout or one group; it opens on the knockout once
 * that has started, otherwise on the viewer's group (or the first). A round
 * robin has no pills. Each list shows the matches to play, then the played
 * ones; matches have no fixed order. The viewer's matches have an orange edge
 * and the pending ones say "Your match". A played match opens its details; an unplayed
 * one opens the start sheet for scorers.
 */
export default function MarcadorMatches({
  tournament,
  players = [],
  myTeamId = null,
  canScore = false,
  onStartMatch,
  onMatchClick,
}) {
  const teams  = tournament.teams || []
  const groups = tournament.groups || []
  const done   = tournament.status === 'completed'
  const rounds = (tournament.knockout?.rounds || []).filter(r => (r.matches || []).length)
  const real   = ms => (ms || []).filter(m => m.team1 && m.team2)
  const rr     = real(tournament.matches)

  const list = matches => (
    <MatchList
      matches={matches}
      teams={teams}
      players={players}
      myTeamId={myTeamId}
      closed={done}
      onClick={onMatchClick}
      onStart={canScore && !done ? onStartMatch : undefined}
    />
  )

  const mineGroup = groups.find(g => (g.teamIds || []).includes(myTeamId))?.id
  const pills = [
    ...(rounds.length ? [{ id: 'ko', label: 'Knockout' }] : []),
    ...groups.filter(g => real(g.matches).length).map(g => ({ id: g.id, label: g.name })),
  ]
  const fallback = rounds.length ? 'ko' : (pills.some(p => p.id === mineGroup) ? mineGroup : pills[0]?.id)
  const [picked, setPicked] = useState(null)
  const part = pills.some(p => p.id === picked) ? picked : fallback

  if (!pills.length && !rr.length) {
    return (
      <div className="px-4 mb-6">
        <MarcadorEmpty title="No matches yet" text="They show up here once the tournament starts." />
      </div>
    )
  }

  const playedOf = ms => {
    const n = ms.filter(m => m.played).length
    return n === ms.length ? 'All played' : `${n} of ${ms.length} played`
  }

  return (
    <div className="flex flex-col">
      {pills.length > 1 && (
        <MarcadorPills items={pills} active={part} onChange={setPicked} className="px-4 mb-4" />
      )}

      {part === 'ko' && rounds.map(r => {
        const unplayed = done && r.matches.every(m => !m.played)
        return (
          <section key={r.id} className="px-4 mb-6">
            <MarcadorTitle>{roundLabel(r.id)}</MarcadorTitle>
            {unplayed ? <div className="text-[15px] text-dim">Not played</div> : list(r.matches)}
          </section>
        )
      })}

      {groups.filter(g => g.id === part).map(g => {
        const ms = real(g.matches)
        return (
          <section key={g.id} className="px-4 mb-6">
            <MarcadorTitle aside={playedOf(ms)}>{g.name}</MarcadorTitle>
            {list(ms)}
          </section>
        )
      })}

      {!groups.length && rr.length > 0 && (
        <section className="px-4 mb-6">
          <MarcadorTitle aside={playedOf(rr)}>Matches</MarcadorTitle>
          {list(rr)}
        </section>
      )}
    </div>
  )
}
