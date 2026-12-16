import { getPodiumTeams } from '../../lib/leagueInsights'
import { describeTeamById } from '../../lib/teamDisplay'

/** Finished tournament: orange champions card with 2nd and 3rd under it. */
export default function MarcadorPodium({ tournament, players = [], onOpenResults }) {
  const podium = getPodiumTeams(tournament)
  if (!podium?.firstTeamId) return null
  const teams = tournament.teams || []
  const d = id => describeTeamById(teams, id, players)
  const champ = d(podium.firstTeamId)
  const Tag = onOpenResults ? 'button' : 'div'
  return (
    <Tag
      {...(onOpenResults ? { type: 'button', onClick: onOpenResults } : {})}
      className={`mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-[#0F1923] border-0 px-[18px] pt-4 pb-4 flex flex-col gap-1.5 text-left ${onOpenResults ? 'cursor-pointer active:opacity-90' : ''}`}
    >
      <span className="text-[12px] font-bold tracking-[0.08em] uppercase">Champions</span>
      <span className="font-display text-[40px] leading-none">{champ.title}</span>
      {champ.subtitle && <span className="text-[14px] font-semibold">{champ.subtitle}</span>}
      {(podium.secondTeamId || podium.thirdTeamId) && (
        <span className="mt-2 pt-2 border-t border-[#0F1923]/20 flex flex-col gap-0.5 text-[14px] font-semibold">
          {podium.secondTeamId && <span className="truncate"><span className="font-display text-[20px] mr-2">2</span>{d(podium.secondTeamId).title}</span>}
          {podium.thirdTeamId && <span className="truncate"><span className="font-display text-[20px] mr-2">3</span>{d(podium.thirdTeamId).title}</span>}
        </span>
      )}
    </Tag>
  )
}
