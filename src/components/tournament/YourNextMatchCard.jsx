import { describeTeamById } from '../../lib/teamDisplay'
import { roundLabel } from '../../lib/tournament'
import { MarcadorLabel } from '../Marcador'

/** Every unplayed match of the viewer's team, with its group or round. */
function myPendingMatches(tournament, myTeamId) {
  if (!tournament || !myTeamId) return []
  const all = [
    ...(tournament.groups || []).flatMap(g => (g.matches || []).map(m => ({ match: m, label: g.name }))),
    ...((tournament.groups || []).length ? [] : (tournament.matches || []).map(m => ({ match: m, label: 'Round robin' }))),
    ...(tournament.knockout?.rounds || []).flatMap(r => (r.matches || []).map(m => ({ match: m, label: roundLabel(r.id) }))),
  ]
  return all.filter(({ match: m }) =>
    !m.played && m.team1 && m.team2 && (m.team1 === myTeamId || m.team2 === myTeamId)
  )
}

/**
 * YourNextMatchCard — the orange card on top of a running tournament (laptop
 * layout): the viewer's matches still to play, each "vs" the rival in big
 * type with its group or round. Matches have no fixed order (each referee
 * starts whichever match the teams are free for), so the card never says
 * which one comes next. Tapping it opens the first one's part of the list.
 */
export default function YourNextMatchCard({ tournament, players = [], myTeamId, onOpen }) {
  const pending = myPendingMatches(tournament, myTeamId)
  if (!pending.length) return null

  const teams = tournament.teams || []
  const shown = pending.slice(0, 3)
  const rival = m => describeTeamById(teams, m.team1 === myTeamId ? m.team2 : m.team1, players)

  return (
    <button
      type="button"
      onClick={() => onOpen?.(pending[0].match)}
      className="mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-on-accent border-0 px-[18px] pt-4 pb-[18px] flex flex-col gap-2 text-left cursor-pointer active:opacity-90"
    >
      <MarcadorLabel className="font-bold truncate">
        Your {pending.length === 1 ? 'match' : 'matches'} to play · {pending.length}
      </MarcadorLabel>
      {shown.map(({ match, label }) => {
        const r = rival(match)
        return (
          <span key={match.id} className="flex items-baseline gap-2 min-w-0">
            <span className="font-display text-[22px] leading-none opacity-70 shrink-0">vs</span>
            <span className="font-display text-[32px] leading-none truncate">{r.title}</span>
            <span className="ml-auto pl-2 text-[13px] font-semibold shrink-0">{label}</span>
          </span>
        )
      })}
      {pending.length > shown.length && (
        <span className="text-[14px] font-bold">+{pending.length - shown.length} more</span>
      )}
    </button>
  )
}
