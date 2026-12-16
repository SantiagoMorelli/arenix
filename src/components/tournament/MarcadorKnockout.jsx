import { roundLabel } from '../../lib/tournament'
import { describeTeamById } from '../../lib/teamDisplay'
import { MarcadorTitle } from '../Marcador'
import { MarcadorMatch } from './MarcadorParts'

/** Knockout tab: each round's matches as scoreboards, final last. */
export default function MarcadorKnockout({
  tournament,
  players = [],
  myTeamId = null,
  canScore = false,
  onStartMatch,
  onMatchClick,
}) {
  const teams  = tournament.teams || []
  const done   = tournament.status === 'completed'
  const info   = id => describeTeamById(teams, id, players)
  const rounds = (tournament.knockout?.rounds || []).filter(r => (r.matches || []).length)

  if (!rounds.length) {
    return (
      <div className="px-4 py-10 text-center text-[15px] text-dim">
        {(tournament.groups || []).length
          ? 'The knockout shows up once the groups are played.'
          : 'The final shows up once every match is played.'}
      </div>
    )
  }

  const openMatch = m => {
    if (m.played) onMatchClick?.(m)
    else if (canScore && !done && m.team1 && m.team2) onStartMatch?.(m)
  }

  return (
    <div className="flex flex-col">
      {rounds.map(r => {
        const unplayed = done && r.matches.every(m => !m.played)
        return (
          <section key={r.id} className="px-4 mb-6">
            <MarcadorTitle>{roundLabel(r.id)}</MarcadorTitle>
            {unplayed ? (
              <div className="text-[15px] text-dim">Not played</div>
            ) : (
              <div className="flex flex-col gap-2">
                {r.matches.map(m => (
                  <MarcadorMatch
                    key={m.id}
                    match={m}
                    info={id => (id ? info(id) : { title: 'To be decided' })}
                    myTeamId={myTeamId}
                    onClick={m.team1 && m.team2 ? openMatch : null}
                  />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
