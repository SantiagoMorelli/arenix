import { ChevronRight } from 'lucide-react'
import { getPodiumTeams } from '../../lib/leagueInsights'
import { describeTeamById } from '../../lib/teamDisplay'

/**
 * Finished tournament: orange champions card with 2nd and 3rd under it.
 * When a 3rd-place match was set up but not played, 3rd says it comes from
 * the table. With onOpenResults the card opens the final standings and
 * awards, and says so on its last line.
 */
export default function MarcadorPodium({ tournament, players = [], onOpenResults }) {
  const podium = getPodiumTeams(tournament)
  if (!podium?.firstTeamId) return null
  const teams = tournament.teams || []
  const d = id => describeTeamById(teams, id, players)
  const champ = d(podium.firstTeamId)
  const thirdMatch = tournament.knockout?.rounds?.find(r => r.id === 'third_place')?.matches?.[0]
  const thirdNote = thirdMatch && !thirdMatch.played ? 'by standings' : null
  const others = [
    podium.secondTeamId && { rank: 2, id: podium.secondTeamId, note: null },
    podium.thirdTeamId && { rank: 3, id: podium.thirdTeamId, note: thirdNote },
  ].filter(Boolean)

  const Tag = onOpenResults ? 'button' : 'div'
  return (
    <Tag
      {...(onOpenResults ? { type: 'button', onClick: onOpenResults } : {})}
      className={`mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-[#0F1923] border-0 px-[18px] pt-4 pb-4 flex flex-col gap-1.5 text-left ${onOpenResults ? 'cursor-pointer active:opacity-90' : ''}`}
    >
      <span className="text-[12px] font-bold tracking-[0.08em] uppercase">Champions</span>
      <span className="font-display text-[40px] leading-none break-words lg:text-[44px]">{champ.title}</span>
      {champ.subtitle && <span className="text-[14px] font-semibold">{champ.subtitle}</span>}
      {others.length > 0 && (
        <span className="mt-2 pt-2 border-t border-[#0F1923]/20 flex flex-col gap-0.5 text-[15px] font-semibold">
          {others.map(o => (
            <span key={o.rank} className="truncate">
              <span className="font-display text-[22px] mr-2">{o.rank}</span>
              {d(o.id).title}
              {o.note && <span className="font-medium"> · {o.note}</span>}
            </span>
          ))}
        </span>
      )}
      {onOpenResults && (
        <span className="mt-1 pt-2 border-t border-[#0F1923]/20 flex items-center justify-between gap-2 text-[15px] font-bold">
          Final standings & awards
          <ChevronRight size={20} className="shrink-0" />
        </span>
      )}
    </Tag>
  )
}
