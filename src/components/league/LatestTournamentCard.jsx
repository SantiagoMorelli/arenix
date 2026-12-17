import { TournamentRow } from './TournamentsTab'

/**
 * The league's latest tournament as one card: the one being played now (with
 * its Live mark), or else the last one played with who won. Tapping it opens
 * the tournament. Renders nothing when the league has no such tournament.
 */
export default function LatestTournamentCard({ league, liveTournaments = [], myPlayerId = null, onOpen, className = '' }) {
  const lastPlayed = [...(league.tournaments || [])].reverse().find(t => t.status === 'completed')
  const latest = liveTournaments[0] || lastPlayed || null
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
