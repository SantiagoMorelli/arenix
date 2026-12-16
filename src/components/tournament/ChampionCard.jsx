import { Trophy, ChevronRight } from 'lucide-react'
import { getPodiumTeams } from '../../lib/leagueInsights'
import PlayerAvatar from '../PlayerAvatar'
import TeamName from '../TeamName'
import { describeTeam } from '../../lib/teamDisplay'

/**
 * ChampionCard — top of a finished tournament (Mixto style): the champion
 * as TeamName shows every team (names first, number badge), runner-up and 3rd place underneath, and a
 * row that opens the full results (final standings, awards, records).
 *
 * Props:
 *   tournament  completed tournament
 *   players     league players (for the names)
 *   onOpenResults  fn() — opens the full results screen
 */
export default function ChampionCard({ tournament, players = [], onOpenResults }) {
  const podium = getPodiumTeams(tournament)
  const teams  = tournament.teams || []

  const info = teamId => describeTeam(teams.find(t => t.id === teamId), players)
  const teamPlayers = teamId => {
    const team = teams.find(t => t.id === teamId)
    return (team?.players || []).map(pid => players.find(x => x.id === pid)).filter(Boolean)
  }
  const avatars = (teamId, size) => {
    const list = teamPlayers(teamId)
    if (!list.length) return null
    return (
      <div className="flex -space-x-1 shrink-0">
        {list.map(p => (
          <PlayerAvatar key={p.id} player={p} className={`${size} rounded-full ring-2 ring-surface`} />
        ))}
      </div>
    )
  }

  // With only a final, 3rd place comes from the table. When a 3rd-place
  // match was set up but never played, say so, so it doesn't contradict
  // the "Not played" match below.
  const thirdMatch = tournament.knockout?.rounds?.find(r => r.id === 'third_place')?.matches?.[0]
  const thirdLabel = thirdMatch && !thirdMatch.played ? '3rd by standings' : '3rd place'

  const championId = podium?.firstTeamId
  const others = [
    podium?.secondTeamId ? { rank: 2, id: podium.secondTeamId, label: 'Runner-up' } : null,
    podium?.thirdTeamId  ? { rank: 3, id: podium.thirdTeamId,  label: thirdLabel } : null,
  ].filter(Boolean)

  return (
    <div className="mx-4 mb-4 bg-surface rounded-[18px] overflow-hidden shrink-0">
      {championId ? (
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <span className="w-12 h-12 rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0">
            <Trophy size={24} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-accent">Champion</div>
            <TeamName
              info={info(championId)}
              titleClassName="text-[20px] font-bold text-text leading-tight"
            />
          </div>
          {avatars(championId, 'w-10 h-10 text-[14px]')}
        </div>
      ) : (
        <div className="px-4 pt-4 pb-3 text-[16px] font-semibold text-text">Tournament complete</div>
      )}

      {others.length > 0 && (
        <div className="divide-y divide-line border-t border-line">
          {others.map(o => (
            <div key={o.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-6 h-6 rounded-full bg-alt text-dim text-[12px] font-bold flex items-center justify-center shrink-0">
                {o.rank}
              </span>
              {avatars(o.id, 'w-7 h-7 text-[11px]')}
              <TeamName
                info={info(o.id)}
                className="flex-1"
                titleClassName="text-[15px] font-semibold text-text"
              />
              <span className="text-[13px] text-dim shrink-0">{o.label}</span>
            </div>
          ))}
        </div>
      )}

      {onOpenResults && (
        <button
          type="button"
          onClick={onOpenResults}
          className="w-full flex items-center justify-between gap-2 px-4 h-12 border-0 border-t border-line bg-transparent text-accent text-[15px] font-semibold cursor-pointer active:bg-alt/60"
        >
          Final standings and awards
          <ChevronRight size={18} className="shrink-0" />
        </button>
      )}
    </div>
  )
}
