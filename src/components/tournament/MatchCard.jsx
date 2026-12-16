import { describeTeamById } from '../../lib/teamDisplay'
import { MarcadorMatch } from './MarcadorParts'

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
 *   upNext    this is the next match to play — the only one marked "Up next"
 */
export default function MatchCard({ match: m, label, teams = [], players = [], onStart, onClick, myTeamId = null, closed = false, upNext = false }) {
  const ready = !m.played && m.team1 && m.team2
  const info = id => (id ? describeTeamById(teams, id, players) : { title: 'To be decided' })

  const status = m.played
    ? null
    : closed
      ? 'Not played'
      : ready
        ? (upNext ? 'Up next' : null)
        : 'Waiting'

  const note = (label || status) ? (
    <>
      {label}
      {label && status ? ' · ' : ''}
      {status && <span className={status === 'Up next' ? 'text-accent' : ''}>{status}</span>}
    </>
  ) : null

  const tap = m.played && typeof onClick === 'function'
    ? onClick
    : ready && !closed && typeof onStart === 'function'
      ? onStart
      : null

  return <MarcadorMatch match={m} info={info} myTeamId={myTeamId} note={note} onClick={tap} />
}
