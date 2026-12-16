import { getPodiumTeams } from '../../lib/leagueInsights'
import { describeTeamById } from '../../lib/teamDisplay'
import { MarcadorLabel } from '../Marcador'

/**
 * ChampionCard — top of a finished tournament (laptop layout): the orange
 * champions card with 2nd and 3rd under it, like the phone's podium. When a
 * 3rd-place match was set up but not played, 3rd says it comes from the
 * table. Tapping it opens the full results (final standings, awards).
 *
 * Props:
 *   tournament     completed tournament
 *   players        league players (for the names)
 *   onOpenResults  fn() — opens the full results screen
 */
export default function ChampionCard({ tournament, players = [], onOpenResults }) {
  const podium = getPodiumTeams(tournament)
  const teams  = tournament.teams || []
  const d = id => describeTeamById(teams, id, players)

  const thirdMatch = tournament.knockout?.rounds?.find(r => r.id === 'third_place')?.matches?.[0]
  const thirdNote = thirdMatch && !thirdMatch.played ? 'by standings' : null

  const championId = podium?.firstTeamId
  const champ = championId ? d(championId) : null
  const others = [
    podium?.secondTeamId ? { rank: 2, id: podium.secondTeamId, note: null } : null,
    podium?.thirdTeamId  ? { rank: 3, id: podium.thirdTeamId,  note: thirdNote } : null,
  ].filter(Boolean)

  const Tag = onOpenResults ? 'button' : 'div'
  return (
    <Tag
      {...(onOpenResults ? { type: 'button', onClick: onOpenResults } : {})}
      className={`mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-[#0F1923] border-0 px-[18px] pt-4 pb-4 flex flex-col gap-1.5 text-left ${onOpenResults ? 'cursor-pointer active:opacity-90' : ''}`}
    >
      <MarcadorLabel className="font-bold">{champ ? 'Champions' : 'Tournament complete'}</MarcadorLabel>
      {champ && <span className="font-display text-[44px] leading-none">{champ.title}</span>}
      {champ?.subtitle && <span className="text-[14px] font-semibold">{champ.subtitle}</span>}
      {others.length > 0 && (
        <span className="mt-2 pt-2 border-t border-[#0F1923]/20 flex flex-col gap-0.5 text-[15px] font-semibold">
          {others.map(o => (
            <span key={o.id} className="truncate">
              <span className="font-display text-[22px] mr-2">{o.rank}</span>
              {d(o.id).title}
              {o.note && <span className="opacity-70"> · {o.note}</span>}
            </span>
          ))}
        </span>
      )}
      {onOpenResults && <span className="mt-1 text-[14px] font-bold">See final standings and awards</span>}
    </Tag>
  )
}
