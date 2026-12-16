import { useState } from 'react'
import { roundLabel } from '../../lib/tournament'
import { describeTeamById } from '../../lib/teamDisplay'
import { MarcadorTitle, MarcadorPills } from '../Marcador'
import { MarcadorMatch } from './MarcadorParts'

/**
 * Matches tab: the tournament's matches as scoreboards, one part at a time.
 * Pills on top pick the knockout or one group; it opens on the knockout once
 * that has started, otherwise on the viewer's group (or the first). A round
 * robin has no pills. The viewer's matches have an orange edge. A played match opens
 * its details; an unplayed one opens the start sheet for scorers.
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
  const info   = id => (id ? describeTeamById(teams, id, players) : { title: 'To be decided' })
  const rounds = (tournament.knockout?.rounds || []).filter(r => (r.matches || []).length)
  const rr     = tournament.matches || []
  const real   = ms => (ms || []).filter(m => m.team1 && m.team2)

  const openMatch = m => {
    if (m.played) onMatchClick?.(m)
    else if (canScore && !done && m.team1 && m.team2) onStartMatch?.(m)
  }

  const list = (matches, { showTbd = false } = {}) => (
    <div className="flex flex-col gap-2">
      {matches.filter(m => showTbd || (m.team1 && m.team2)).map(m => (
        <MarcadorMatch
          key={m.id}
          match={m}
          info={info}
          myTeamId={myTeamId}
          onClick={m.team1 && m.team2 ? openMatch : null}
        />
      ))}
    </div>
  )

  const mineGroup = groups.find(g => (g.teamIds || []).includes(myTeamId))?.id
  const pills = [
    ...(rounds.length ? [{ id: 'ko', label: 'Knockout' }] : []),
    ...groups.filter(g => real(g.matches).length).map(g => ({ id: g.id, label: g.name })),
  ]
  const fallback = rounds.length ? 'ko' : (mineGroup || pills[0]?.id)
  const [picked, setPicked] = useState(null)
  const part = pills.some(p => p.id === picked) ? picked : fallback

  if (!rounds.length && !groups.length && !rr.length) {
    return <div className="px-4 py-10 text-center text-[15px] text-dim">The matches show up here once the tournament starts.</div>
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
            {unplayed ? <div className="text-[15px] text-dim">Not played</div> : list(r.matches, { showTbd: true })}
          </section>
        )
      })}

      {groups.filter(g => g.id === part).map(g => {
        const ms = real(g.matches)
        const played = ms.filter(m => m.played).length
        return (
          <section key={g.id} className="px-4 mb-6">
            <MarcadorTitle aside={`${played} of ${ms.length} played`}>{g.name}</MarcadorTitle>
            {list(ms)}
          </section>
        )
      })}

      {!groups.length && rr.length > 0 && (
        <section className="px-4 mb-6">
          <MarcadorTitle aside={`${rr.filter(m => m.played).length} of ${rr.length} played`}>Matches</MarcadorTitle>
          {list(rr)}
        </section>
      )}
    </div>
  )
}
