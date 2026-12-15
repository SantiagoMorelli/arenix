import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'
import SectionTitle from './SectionTitle'

export default function KnockoutResults({ tournament, onMatchClick, players = [] }) {
  const rounds = (tournament.knockout?.rounds || [])
    .filter(r => r.matches.some(m => m.team1 && m.team2))

  if (!rounds.length) return null

  return (
    <div className="mt-6">
      <SectionTitle>Knockout</SectionTitle>

      {rounds.map(round => (
        <div key={round.id} className="mb-4">
          <div className="text-[13px] font-semibold text-dim mb-1.5">
            {roundLabel(round.id)}
          </div>

          <div className="flex flex-col gap-2.5">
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
        </div>
      ))}
    </div>
  )
}
