import { useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { calcOverallStandings } from '../lib/standings'
import { getAllMatches } from '../lib/tournament'
import { resolveScoringLevel } from '../lib/scoring'
import { computePlayerStats, computeMatchRecords } from '../lib/tournamentStats'
import { Awards, MatchRecords } from './stats/TournamentAwards'
import TieBreakerControls from './standings/TieBreakerControls'
import AwardRankingSheet from './stats/AwardRankingSheet'
import MatchBreakdownSheet from './stats/MatchBreakdownSheet'
import TeamDetailSheet from './stats/TeamDetailSheet'
import PlayerTournamentDetailSheet from './stats/PlayerTournamentDetailSheet'
import { MarcadorTitle } from './Marcador'
import MarcadorPodium from './tournament/MarcadorPodium'
import { MarcadorTable } from './tournament/MarcadorParts'
import StandingsViewBar from './tournament/StandingsViewBar'
import StatsLoading from './StatsLoading'

/**
 * Final standings & awards of a finished tournament, in the Marcador style:
 * the champions card, the full standings table ("See full table" under it), player awards
 * and match records as short lists. Each row opens its detail sheet.
 */

// ─── Main component ───────────────────────────────────────────────────────────

export default function TournamentStatsScreen({ tournament, league, leaguePlayers, onClose, tbOptions, onTbOptionsChange, isAdmin = false, loading = false }) {
  const allMatches = useMemo(() => getAllMatches(tournament), [tournament])
  const playerStats = useMemo(() => computePlayerStats(allMatches), [allMatches])
  const records = useMemo(() => computeMatchRecords(allMatches), [allMatches])
  const scoringLevel = useMemo(() => resolveScoringLevel(tournament, league), [tournament, league])
  const showPlayerAwards = scoringLevel >= 2
  const DEFAULT_TB = { tieBreakerMode: 'id', seedMap: {}, drawMap: {} }
  // If not controlled from parent, fall back to local state (e.g. when used outside TournamentDetail)
  const [localTbOptions, setLocalTbOptions] = useState(DEFAULT_TB)
  const effectiveTbOptions = tbOptions ?? localTbOptions
  const effectiveOnTbOptionsChange = onTbOptionsChange ?? setLocalTbOptions

  const [activeSheet, setActiveSheet] = useState(null)
  const [view, setView] = useState('short')
  const closeSheet = () => setActiveSheet(null)

  const playerNameOf = (pid) => {
    const p = leaguePlayers.find(x => x.id === pid)
    return p ? (p.displayName || p.nickname || p.name) : 'Player'
  }

  const standings = calcOverallStandings(tournament.teams, allMatches, leaguePlayers, effectiveTbOptions)

  return (
    <div className="absolute inset-0 z-[110] bg-bg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-1 pb-3 flex-shrink-0 bg-bg md:px-[max(1rem,calc((100%-728px)/2))] lg:px-[max(2rem,calc((100%-968px)/2))] lg:pt-4">
        <button
          type="button"
          onClick={onClose}
          className="h-11 -ml-1.5 flex items-center gap-0.5 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
        >
          <ChevronLeft size={20} /> Back
        </button>
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{tournament.name}</div>
        <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">Final standings</h1>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto pt-2 pb-8 md:px-[max(0px,calc((100%-760px)/2))] lg:px-[max(1rem,calc((100%-1000px)/2))]">

        {/* Waiting for the point logs (awards, records, team details) */}
        {loading ? <StatsLoading /> : <>
        <MarcadorPodium tournament={tournament} players={leaguePlayers} />

        <section className="px-4 mb-6">
          <MarcadorTitle aside="Tap a team for details">Standings</MarcadorTitle>
          <MarcadorTable
            rows={standings}
            teams={tournament.teams}
            players={leaguePlayers}
            view={view}
            onRowClick={(_, team) => team && setActiveSheet({ kind: 'team', payload: { team } })}
          />
          <StandingsViewBar view={view} onChange={setView} className="mt-1" />
          {isAdmin && (
            <div className="mt-3">
              <TieBreakerControls teams={tournament.teams} players={leaguePlayers} value={effectiveTbOptions} onChange={effectiveOnTbOptionsChange} accent="accent" />
            </div>
          )}
        </section>

        {showPlayerAwards && (
          <section className="mb-6">
            <div className="px-4"><MarcadorTitle>Player awards</MarcadorTitle></div>
            <Awards
              playerStats={playerStats}
              leaguePlayers={leaguePlayers}
              scoringLevel={scoringLevel}
              onSelectAward={({ award, ranked }) => setActiveSheet({ kind: 'award', payload: { award, ranked } })}
            />
          </section>
        )}

        <section className="mb-2">
          <div className="px-4"><MarcadorTitle>Match records</MarcadorTitle></div>
          <MatchRecords
            records={records}
            tournament={tournament}
            players={leaguePlayers}
            onSelectRecord={({ match, title }) => setActiveSheet({ kind: 'match', payload: { match, title } })}
          />
        </section>
        </>}

      </div>

      {/* ── Drill-down sheets ─────────────────────────────────────────────── */}
      <AwardRankingSheet
        open={activeSheet?.kind === 'award'}
        onClose={closeSheet}
        title={activeSheet?.payload?.award?.title}
        tagline={activeSheet?.payload?.award?.tagline}
        Icon={activeSheet?.payload?.award?.Icon}
        funny={activeSheet?.payload?.award?.funny}
        valueLabel={activeSheet?.payload?.award?.valueLabel}
        secondaryLabel={activeSheet?.payload?.award?.secondaryLabel}
        entries={activeSheet?.payload?.ranked || []}
      />

      <MatchBreakdownSheet
        open={activeSheet?.kind === 'match'}
        onClose={closeSheet}
        match={activeSheet?.payload?.match}
        tournament={tournament}
        leaguePlayers={leaguePlayers}
        recordTitle={activeSheet?.payload?.title}
      />

      <TeamDetailSheet
        open={activeSheet?.kind === 'team'}
        onClose={closeSheet}
        team={activeSheet?.payload?.team}
        allMatches={allMatches}
        leaguePlayers={leaguePlayers}
        onSelectPlayer={(pid) => setActiveSheet({
          kind: 'player',
          payload: { pid, name: playerNameOf(pid), prevTeam: activeSheet?.payload?.team },
        })}
      />

      <PlayerTournamentDetailSheet
        open={activeSheet?.kind === 'player'}
        onClose={() => {
          // Pop back to the team sheet that opened this player view.
          const prev = activeSheet?.payload?.prevTeam
          if (prev) setActiveSheet({ kind: 'team', payload: { team: prev } })
          else closeSheet()
        }}
        playerId={activeSheet?.payload?.pid}
        playerName={activeSheet?.payload?.name}
        allMatches={allMatches}
        scoringLevel={scoringLevel}
      />
    </div>
  )
}
