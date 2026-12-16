import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'
import { MarcadorTitle } from '../Marcador'

/** The knockout as Marcador scoreboards, one section per round. */
export default function KnockoutResults({ tournament, onMatchClick, players = [] }) {
  const rounds = (tournament.knockout?.rounds || [])
    .filter(r => r.matches.some(m => m.team1 && m.team2))

  if (!rounds.length) return null

  return (
    <div className="mt-2">
      {rounds.map(round => (
        <section key={round.id} className="mb-6">
          <MarcadorTitle>{roundLabel(round.id)}</MarcadorTitle>
          <div className="flex flex-col gap-2">
            {round.matches
              .filter(m => m.team1 && m.team2)
              .map(m => (
                <MatchCard
                  key={m.id}
                  match={m}
                  teams={tournament.teams}
                  players={players}
                  closed={tournament.status === 'completed'}
                  onClick={onMatchClick}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}
