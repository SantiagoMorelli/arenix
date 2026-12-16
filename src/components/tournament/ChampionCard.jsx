import { getPodiumTeams } from '../../lib/leagueInsights'
import MarcadorPodium from './MarcadorPodium'

/**
 * ChampionCard — top of a finished tournament (laptop layout): the same
 * orange champions card as the phone (MarcadorPodium). Without a champion
 * (a tournament closed before its final) it still offers the full results.
 *
 * Props:
 *   tournament     completed tournament
 *   players        league players (for the names)
 *   onOpenResults  fn() — opens the full results screen
 */
export default function ChampionCard({ tournament, players = [], onOpenResults }) {
  if (getPodiumTeams(tournament)?.firstTeamId) {
    return <MarcadorPodium tournament={tournament} players={players} onOpenResults={onOpenResults} />
  }
  if (!onOpenResults) return null
  return (
    <button
      type="button"
      onClick={onOpenResults}
      className="mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-surface border-0 px-[18px] py-4 flex flex-col gap-1 text-left cursor-pointer active:opacity-80"
    >
      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Tournament complete</span>
      <span className="text-[16px] font-semibold text-accent">Final standings & awards</span>
    </button>
  )
}
