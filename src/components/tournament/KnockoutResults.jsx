import { roundLabel } from '../../lib/tournament'
import MatchCard from './MatchCard'

export default function KnockoutResults({ tournament, onMatchClick, players = [] }) {
  const rounds = (tournament.knockout?.rounds || [])
    .filter(r => r.matches.some(m => m.team1 && m.team2))

  if (!rounds.length) return null

  return (
    <div className="mt-5">
      <div className="text-[12px] font-bold text-accent tracking-wide uppercase mb-2.5">
        Knockout Stage
      </div>

      {rounds.map(round => (
        <div key={round.id} className="mb-3">
          <div className="text-[11px] font-bold text-dim uppercase tracking-wide mb-1.5">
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
                  onClick={onMatchClick}
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}
