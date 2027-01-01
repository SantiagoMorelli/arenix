import { TournamentRow } from './TournamentsTab'

/**
 * The tournament being played now, as one card with its Live mark. Tapping it
 * opens the tournament. Renders nothing when no tournament is live: finished
 * ones stay in the Tournaments tab.
 */
export default function LatestTournamentCard({ league, liveTournaments = [], myPlayerId = null, onOpen, className = '' }) {
  const latest = liveTournaments[0] || null
  if (!latest) return null
  return (
    <div className={`bg-surface rounded-[18px] px-4 ${className}`}>
      <TournamentRow
        tournament={latest}
        players={league.players || []}
        myPlayerId={myPlayerId}
        onClick={() => onOpen?.(latest.id)}
      />
    </div>
  )
}
