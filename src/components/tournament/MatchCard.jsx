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
 *   upNext    this is the next match to play in its list — "Up next"
 *   mineNext  this is the viewer's next match — "You play next" or
 *             "Your next match · N before it", in orange
 *   ahead     with mineNext: matches still to play before it in its list
 */
export default function MatchCard({ match: m, label, teams = [], players = [], onStart, onClick, myTeamId = null, closed = false, upNext = false, mineNext = false, ahead = 0 }) {
  const ready = !m.played && m.team1 && m.team2
  const info = id => (id ? describeTeamById(teams, id, players) : { title: 'To be decided' })
  const mine = ready && !closed && mineNext

  const status = m.played
    ? null
    : closed
      ? 'Not played'
      : !ready
        ? 'Waiting'
        : mine
          ? (ahead > 0 ? `Your next match · ${ahead} before it` : 'You play next')
          : upNext ? 'Up next' : null

  const note = (label || status) ? (
    <>
      {label}
      {label && status ? ' · ' : ''}
      {status && <span className={mine ? 'text-accent' : status === 'Up next' ? 'text-text' : ''}>{status}</span>}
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
 * One list of matches in playing order. The first match still to play says
 * "Up next"; the viewer's first one says how many are to play before it, so
 * a player on the beach knows roughly when to be ready.
 */
export function MatchList({ matches = [], myTeamId = null, ...card }) {
  const pending = matches.filter(m => !m.played && m.team1 && m.team2)
  const mineIdx = myTeamId ? pending.findIndex(m => m.team1 === myTeamId || m.team2 === myTeamId) : -1
  const upNextId = pending[0]?.id
  const mineId = mineIdx >= 0 ? pending[mineIdx].id : null
  return (
    <div className="flex flex-col gap-2">
      {matches.map(m => (
        <MatchCard
          key={m.id}
          match={m}
          myTeamId={myTeamId}
          upNext={m.id === upNextId}
          mineNext={m.id === mineId}
          ahead={mineIdx}
          {...card}
        />
      ))}
    </div>
  )
}
