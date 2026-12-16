import { useMemo, useState } from 'react'
import { getAllMatches } from '../../lib/tournament'
import { computePlayerStats, computeMatchRecords } from '../../lib/tournamentStats'
import { Awards, MatchRecords } from '../stats/TournamentAwards'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import MatchBreakdownSheet from '../stats/MatchBreakdownSheet'
import { MarcadorTitle, MarcadorEmpty } from '../Marcador'

/**
 * StatsTab — live player-award leaders and match records for one tournament.
 * Shows the same awards as the completed-tournament stats screen, but updates
 * as matches are played, so leaders can be followed while the event is live.
 */
export default function StatsTab({ tournament, players, scoringLevel }) {
  const allMatches  = useMemo(() => getAllMatches(tournament), [tournament])
  const playerStats = useMemo(() => computePlayerStats(allMatches), [allMatches])
  const records     = useMemo(() => computeMatchRecords(allMatches), [allMatches])

  const [activeSheet, setActiveSheet] = useState(null)
  const closeSheet = () => setActiveSheet(null)

  const isLive = tournament.status !== 'completed'
  const hasPlayed = allMatches.some(m => m.played)

  if (!hasPlayed) {
    return (
      <div className="px-4">
        <MarcadorEmpty title="No stats yet" text="Awards and records show up here as matches finish." />
      </div>
    )
  }

  return (
    <>
      {/* Player Awards */}
      <div className="mb-6">
        <div className="px-4">
          <MarcadorTitle aside={isLive ? 'So far' : null}>Player awards</MarcadorTitle>
        </div>
        {scoringLevel >= 2 ? (
          <Awards
            playerStats={playerStats}
            leaguePlayers={players}
            scoringLevel={scoringLevel}
            onSelectAward={({ award, ranked }) => setActiveSheet({ kind: 'award', payload: { award, ranked } })}
          />
        ) : (
          <div className="px-4">
            <MarcadorEmpty title="No player awards" text="Awards need matches scored point by point." />
          </div>
        )}
      </div>

      {/* Match Records */}
      <div className="mb-4">
        <div className="px-4">
          <MarcadorTitle>Match records</MarcadorTitle>
        </div>
        <MatchRecords
          records={records}
          tournament={tournament}
          players={players}
          onSelectRecord={({ match, title }) => setActiveSheet({ kind: 'match', payload: { match, title } })}
        />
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
        leaguePlayers={players}
        recordTitle={activeSheet?.payload?.title}
      />
    </>
  )
}
