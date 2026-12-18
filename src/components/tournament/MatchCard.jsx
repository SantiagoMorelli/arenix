import { describeTeamById, teamNumberLabel } from '../../lib/teamDisplay'
import { useTeamNumbers } from '../../contexts/TeamNumbersContext'
import { MarcadorMatch } from './MarcadorParts'
import { MarcadorLabel } from '../Marcador'

/**
 * MatchCard — one tournament match (pending or played) as a Marcador
 * scoreboard (MarcadorMatch): a small label line, then one line per team
 * with the score in Bebas; the winner's score in orange, the viewer's team
 * in orange with an orange edge.
 *
 * Props:
 *   match     tournament match ({ team1, team2, played, winner, score1, score2 })
 *   label     string — group / round name on the label line
 *   teams     tournament.teams
 *   players   league players (for the names)
 *   onStart   fn(match) — a tap on a pending match opens the start sheet
 *   onClick   fn(match) — a tap on a played match opens its stats
 *   myTeamId  the signed-in player's team
 *   closed    the tournament is closed — an unplayed match says "Not played"
 *
 * Matches have no fixed order: the list is only a suggestion and each referee
 * starts whichever match the teams are free for. So a pending match never says
 * "next"; the viewer's own pending matches just say "Your match" in orange.
 */
export default function MatchCard({ match: m, label, teams = [], players = [], onStart, onClick, myTeamId = null, closed = false }) {
  const ready = !m.played && m.team1 && m.team2
  const { show: showNumber } = useTeamNumbers()
  const info = id => {
    if (!id) return { title: 'To be decided' }
    const d = describeTeamById(teams, id, players)
    // "Team 4" under the names when this viewer turned team numbers on.
    return { ...d, numberLabel: showNumber && d.names?.length ? teamNumberLabel(d) : null }
  }
  const mine = ready && !closed && !!myTeamId && (m.team1 === myTeamId || m.team2 === myTeamId)

  const status = m.played
    ? null
    : closed
      ? 'Not played'
      : !ready
        ? 'Waiting'
        : mine
          ? 'Your match'
          : null

  const note = (label || status) ? (
    <>
      {label}
      {label && status ? ' · ' : ''}
      {status && <span className={mine ? 'text-accent' : ''}>{status}</span>}
    </>
  ) : null

  const tap = m.played && typeof onClick === 'function'
    ? onClick
    : ready && !closed && typeof onStart === 'function'
      ? onStart
      : null

  return <MarcadorMatch match={m} info={info} myTeamId={myTeamId} note={note} onClick={tap} />
}

/**
 * One list of matches: the ones still to play first (in the suggested order,
 * which referees don't have to follow), then the played ones.
 */
export function MatchList({ matches = [], myTeamId = null, ...card }) {
  const toPlay = matches.filter(m => !m.played)
  const played = matches.filter(m => m.played)
  const both = toPlay.length > 0 && played.length > 0
  const rows = ms => ms.map(m => <MatchCard key={m.id} match={m} myTeamId={myTeamId} {...card} />)
  return (
    <div className="flex flex-col gap-2">
      {both && <MarcadorLabel className="px-1 text-dim">To play · {toPlay.length}</MarcadorLabel>}
      {rows(toPlay)}
      {both && <MarcadorLabel className="px-1 pt-3 text-dim">Played · {played.length}</MarcadorLabel>}
      {rows(played)}
    </div>
  )
}
