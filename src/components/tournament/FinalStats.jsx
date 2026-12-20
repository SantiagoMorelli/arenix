import { useMemo, useState } from 'react'
import { calcFinalStandings } from '../../lib/standings'
import { getAllMatches } from '../../lib/tournament'
import { resolveScoringLevel } from '../../lib/scoring'
import { computePlayerStats, computeMatchRecords } from '../../lib/tournamentStats'
import { Awards, MatchRecords } from '../stats/TournamentAwards'
import TieBreakerControls from '../standings/TieBreakerControls'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import MatchBreakdownSheet from '../stats/MatchBreakdownSheet'
import TeamDetailSheet from '../stats/TeamDetailSheet'
import PlayerTournamentDetailSheet from '../stats/PlayerTournamentDetailSheet'
import { MarcadorTitle } from '../Marcador'
import { MarcadorTable } from './MarcadorParts'
import StandingsViewBar, { StandingsKey } from './StandingsViewBar'
import StatsLoading from '../StatsLoading'

/**
 * The Stats tab of a finished tournament, in the Marcador style: the final
 * standings table (All stats / Fewer stats), player awards and match records
 * as short lists. Each row opens its detail sheet. While the tournament runs,
 * the tab shows StatsTab instead.
 */

// ─── Main component ───────────────────────────────────────────────────────────

export default function FinalStats({ tournament, league, leaguePlayers, tbOptions, onTbOptionsChange, isAdmin = false, loading = false, myTeamId = null, focusPlayer = null }) {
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

  const playerNameOf = (pid) => {
    const p = leaguePlayers.find(x => x.id === pid)
    return p ? (p.displayName || p.nickname || p.name) : 'Player'
  }

  // focusPlayer ({ pid, n }) comes from the "Your performance" notice: each
  // new request opens that player's sheet, also on the first render.
  const playerSheet = (pid) => ({ kind: 'player', payload: { pid, name: playerNameOf(pid) } })
  const [activeSheet, setActiveSheet] = useState(() => (focusPlayer?.pid ? playerSheet(focusPlayer.pid) : null))
  const [seenFocus, setSeenFocus] = useState(focusPlayer)
  if (focusPlayer !== seenFocus) {
    setSeenFocus(focusPlayer)
    if (focusPlayer?.pid) setActiveSheet(playerSheet(focusPlayer.pid))
  }
  const [view, setView] = useState('short')
  const closeSheet = () => setActiveSheet(null)

  // Further in the knockout first, then the usual order inside each block
  const standings = calcFinalStandings(tournament.teams, allMatches, tournament.knockout?.rounds || [], leaguePlayers, effectiveTbOptions)

  return (
    <>
        {/* Waiting for the point logs (awards, records, team details) */}
        {loading ? <StatsLoading /> : <>
        <section className="px-4 mb-6">
          <MarcadorTitle aside="Tap a team or a name">Final standings</MarcadorTitle>
          <StandingsViewBar view={view} onChange={setView} />
          <MarcadorTable
            rows={standings}
            teams={tournament.teams}
            players={leaguePlayers}
            view={view}
            myTeamId={myTeamId}
            onRowClick={(_, team) => team && setActiveSheet({ kind: 'team', payload: { team } })}
            onPlayerClick={(pid) => setActiveSheet(playerSheet(pid))}
          />
          <StandingsKey view={view} mine={!!myTeamId} kind="final" hasKnockout={(tournament.knockout?.rounds || []).length > 0} className="mt-2" />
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
    </>
  )
}
