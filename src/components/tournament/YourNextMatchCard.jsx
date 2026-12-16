import { ChevronRight } from 'lucide-react'
import { teamName } from '../../lib/tournament'
import { findMyNextMatch } from '../../lib/nextMatch'

/**
 * YourNextMatchCard — top of a running tournament (Mixto style): who you
 * play next and in which group or round. Tapping it opens that match in the
 * Matches tab.
 */
export default function YourNextMatchCard({ tournament, players = [], myTeamId, onOpen }) {
  const next = findMyNextMatch(tournament, myTeamId)
  if (!next) return null

  const { match, label } = next
  const teams = tournament.teams || []
  const opponentId = match.team1 === myTeamId ? match.team2 : match.team1
  const opponent = teams.find(t => t.id === opponentId)
  const opponentNames = (opponent?.players || []).map(pid => {
    const p = players.find(x => x.id === pid)
    return p ? (p.displayName || p.nickname || p.name) : '?'
  }).join(' & ')

  return (
    <button
      type="button"
      onClick={() => onOpen?.(match)}
      className="mx-4 mb-4 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent/10 border-0 flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-80 transition-opacity text-left hover:bg-accent/15"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-[13px] font-semibold text-accent truncate">Your next match · {label}</span>
        <span className="block text-[17px] font-semibold text-text leading-snug truncate">
          vs {opponentNames || teamName(teams, opponentId)}
        </span>
        {opponentNames && opponent?.name && (
          <span className="block text-[13px] text-dim truncate">{opponent.name}</span>
        )}
      </span>
      <ChevronRight size={18} className="text-accent shrink-0" />
    </button>
  )
}
