import { describeTeamById } from '../../lib/teamDisplay'
import { findMyNextMatch } from '../../lib/nextMatch'
import { MarcadorLabel } from '../Marcador'

/**
 * YourNextMatchCard — the orange card on top of a running tournament (laptop
 * layout): who you play next, big, in which group or round, and how many
 * matches come before it. Tapping it opens that part of the matches list.
 */
export default function YourNextMatchCard({ tournament, players = [], myTeamId, onOpen }) {
  const next = findMyNextMatch(tournament, myTeamId)
  if (!next) return null

  const { match, label } = next
  const teams = tournament.teams || []
  const opponentId = match.team1 === myTeamId ? match.team2 : match.team1
  const opponent = describeTeamById(teams, opponentId, players)

  // Matches still to play before it in the same list (group, round robin or
  // knockout round), so the player knows roughly when to be ready.
  const lists = [
    ...(tournament.groups || []).map(g => g.matches || []),
    tournament.matches || [],
    ...(tournament.knockout?.rounds || []).map(r => r.matches || []),
  ]
  const own = lists.find(ms => ms.some(m => m.id === match.id)) || []
  const pending = own.filter(m => !m.played && m.team1 && m.team2)
  const ahead = Math.max(pending.findIndex(m => m.id === match.id), 0)
  const when = ahead === 0 ? 'You play next' : `${ahead} ${ahead === 1 ? 'match' : 'matches'} before it`

  return (
    <button
      type="button"
      onClick={() => onOpen?.(match)}
      className="mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-[#0F1923] border-0 px-[18px] pt-4 pb-[18px] flex flex-col gap-1 text-left cursor-pointer active:opacity-90"
    >
      <MarcadorLabel className="font-bold truncate">Your next match · {label}</MarcadorLabel>
      <span className="flex items-baseline gap-2 min-w-0">
        <span className="font-display text-[26px] leading-none opacity-70 shrink-0">vs</span>
        <span className="font-display text-[40px] leading-none truncate">{opponent.title}</span>
      </span>
      {opponent.subtitle && <span className="text-[14px] font-semibold truncate">{opponent.subtitle}</span>}
      <span className="mt-1 text-[14px] font-bold">{when}</span>
    </button>
  )
}
