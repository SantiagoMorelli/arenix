import { ChevronRight, Trophy } from 'lucide-react'

function playerCount(t) {
  return new Set((t.teams || []).flatMap(team => team.players || [])).size
}

/** A tournament that is being played now, shown above the league tabs. */
export default function LiveTournamentCard({ tournament, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="w-full rounded-[18px] bg-success/10 border-0 flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-80 transition-opacity text-left hover:bg-success/15"
    >
      <span className="w-10 h-10 rounded-full bg-success/15 text-success flex items-center justify-center shrink-0">
        <Trophy size={20} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
          <span className="text-[13px] font-semibold text-success">Live now</span>
        </span>
        <span className="block text-[16px] font-semibold text-text leading-tight truncate">{tournament.name}</span>
        <span className="block text-[13px] text-dim">
          {(tournament.teams || []).length} teams · {playerCount(tournament)} players
        </span>
      </span>
      <ChevronRight size={18} className="text-success shrink-0" />
    </button>
  )
}
