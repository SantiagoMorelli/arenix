import { useNavigate } from 'react-router-dom'
import { MarcadorTitle, MarcadorList, MarcadorStatRow } from '../Marcador'

/**
 * LeagueRecords — all-time records across every tournament (completed and
 * live), as one scoreboard list: the record, who holds it, where, and the
 * number in big type. Match records navigate to their tournament; player
 * records open the player stats sheet via `onSelectPlayer(playerId)`.
 */
export default function LeagueRecords({ records, league, onSelectPlayer }) {
  const navigate = useNavigate()
  if (!records) return null

  const { biggestBlowout, closestMatch, bestStreak, bestSingleMatch } = records
  const goToTournament = (tid) => navigate(`/league/${league.id}/tournament/${tid}`)

  const rows = [
    biggestBlowout && {
      key: 'blowout',
      label: 'Biggest blowout',
      name: `${biggestBlowout.winnerLabel} won`,
      note: biggestBlowout.tournamentName,
      value: `${biggestBlowout.winnerScore}–${biggestBlowout.loserScore}`,
      onClick: () => goToTournament(biggestBlowout.tournamentId),
    },
    closestMatch && {
      key: 'closest',
      label: 'Closest match',
      name: `${closestMatch.team1Label} vs ${closestMatch.team2Label}`,
      note: closestMatch.tournamentName,
      value: `${closestMatch.score1}–${closestMatch.score2}`,
      onClick: () => goToTournament(closestMatch.tournamentId),
    },
    bestStreak && {
      key: 'streak',
      label: 'Longest win streak',
      name: bestStreak.name,
      value: bestStreak.streak,
      unit: 'wins',
      onClick: () => onSelectPlayer(bestStreak.playerId),
    },
    bestSingleMatch && {
      key: 'single',
      label: 'Best single match',
      name: bestSingleMatch.name,
      note: bestSingleMatch.tournamentName,
      value: bestSingleMatch.points,
      unit: 'pts',
      onClick: () => onSelectPlayer(bestSingleMatch.playerId),
    },
  ].filter(Boolean)

  if (!rows.length) return null

  return (
    <section className="mb-6">
      <MarcadorTitle aside="All time">Records</MarcadorTitle>
      <MarcadorList>
        {rows.map(({ key, ...row }, i) => (
          <MarcadorStatRow key={key} {...row} last={i === rows.length - 1} />
        ))}
      </MarcadorList>
    </section>
  )
}
