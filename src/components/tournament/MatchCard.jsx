import { teamName, isDefaultTeamName } from '../../lib/tournament'
import PlayerAvatar from '../PlayerAvatar'

/**
 * MatchCard — one design for every tournament match (pending or played),
 * used in the Matches tab and in the knockout results.
 *
 * Layout ("Mixto" style): meta line on top, then one row per team with the
 * players' photos and names, the team name underneath when the admin gave it
 * one, and the score on the right in Bebas.
 * The loser of a played match is dimmed; nothing else changes colour.
 *
 * Props:
 *   match     tournament match ({ team1, team2, played, winner, score1, score2 })
 *   label     string — group / round name shown top-left
 *   teams     tournament.teams
 *   players   league players (for the names under each team)
 *   onStart   fn(match) — shows "Start match" on a pending match when given
 *   onClick   fn(match) — makes a played match tappable (opens its stats)
 *   myTeamId  the signed-in player's team — marked with "You"
 *   closed    the tournament is closed — an unplayed match says "Not played"
 *   upNext    this is the next match to play — the only one marked "Up next"
 */
export default function MatchCard({ match: m, label, teams = [], players = [], onStart, onClick, myTeamId = null, closed = false, upNext = false }) {
  const ready = !m.played && m.team1 && m.team2
  const tappable = m.played && typeof onClick === 'function'

  const teamPlayers = id => {
    const t = teams.find(x => x.id === id)
    return (t?.players || []).map(pid => players.find(x => x.id === pid) || { id: pid, name: 'Unknown' })
  }
  const playerName = p => p.displayName || p.nickname || p.name || 'Unknown'

  const tone = id => (!m.played || m.winner === id ? 'text-text' : 'text-dim')

  const row = (id, score) => {
    const ps = id ? teamPlayers(id) : []
    const tName = id ? teamName(teams, id) : 'TBD'
    const playerLine = ps.map(playerName).join(' & ')
    const title = playerLine || tName
    // The card leads with the players; a name the admin chose stays under them.
    const subtitle = playerLine && !isDefaultTeamName(tName) ? tName : null
    return (
      <div className="flex items-center gap-3 py-1">
        {ps.length > 0 && (
          <div className="flex -space-x-1 shrink-0">
            {ps.slice(0, 2).map(p => (
              <PlayerAvatar
                key={p.id}
                player={p}
                className={`w-7 h-7 rounded-full text-[11px] ring-2 ring-surface ${!m.played || m.winner === id ? '' : 'opacity-60'}`}
              />
            ))}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-[17px] font-semibold leading-snug truncate ${tone(id)}`}>
              {title}
            </span>
            {id && id === myTeamId && (
              <span className="text-[12px] font-bold text-accent shrink-0">You</span>
            )}
          </div>
          {subtitle && <div className="text-[13px] text-dim truncate">{subtitle}</div>}
        </div>
        {m.played && (
          <div className={`font-display text-[38px] leading-none ${tone(id)}`}>{score}</div>
        )}
      </div>
    )
  }

  // A played match needs no status (the score says it); "Final" read like
  // the round name in a knockout. Only the next match to play is "Up next".
  const status = m.played
    ? null
    : closed
      ? <span className="text-dim font-semibold">Not played</span>
      : ready
        ? (upNext ? <span className="text-accent font-semibold">Up next</span> : null)
        : <span className="text-dim font-semibold">Waiting</span>

  const body = (
    <>
      {(label || status) && (
        <div className="flex items-center justify-between gap-3 text-[13px] mb-1">
          <span className="text-dim truncate">{label}</span>
          {status}
        </div>
      )}
      {row(m.team1, m.score1)}
      {row(m.team2, m.score2)}
    </>
  )

  if (tappable) {
    return (
      <button
        onClick={() => onClick(m)}
        className="w-full text-left bg-surface rounded-[18px] px-4 py-3 border-0 cursor-pointer hover:bg-alt transition-colors"
      >
        {body}
      </button>
    )
  }

  return (
    <div className="bg-surface rounded-[18px] px-4 py-3">
      {body}
      {ready && !closed && typeof onStart === 'function' && (
        <button
          onClick={() => onStart(m)}
          className="mt-2 w-full h-11 rounded-xl border-0 bg-alt text-accent text-[15px] font-semibold cursor-pointer"
        >
          Start match
        </button>
      )}
    </div>
  )
}
