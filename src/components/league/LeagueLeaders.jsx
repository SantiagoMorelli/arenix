import { useState } from 'react'
import { rankPlayersByStat } from '../../lib/tournamentStats'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import { LEAGUE_AWARDS, MIN_TO_SHOW } from './leagueAwards'
import { MarcadorTitle, MarcadorList, MarcadorStatRow } from '../Marcador'

/**
 * LeagueLeaders — cumulative award leaderboards across every tournament in
 * the league, live ones included. One scoreboard list: award, leader and
 * their number; a tap opens the full ranking. Renders nothing when no
 * tournament has per-player point logs yet.
 */
// Rows shown before "See all", so the screen stays short.
const PREVIEW_COUNT = 4

export default function LeagueLeaders({ leaderStats, leaguePlayers }) {
  const [activeAward, setActiveAward] = useState(null)
  const [showAll, setShowAll] = useState(false)

  const cards = LEAGUE_AWARDS.map(award => {
    const ranked = rankPlayersByStat(leaderStats, award.statKey, {
      leaguePlayers,
      minThreshold: award.minThreshold || 0,
      gateKey: award.gateKey,
      secondaryKey: award.secondaryKey,
    })
    if (!ranked.length) return null
    if (ranked[0].value < (award.minToShow ?? MIN_TO_SHOW)) return null
    return { award, winner: ranked[0], ranked }
  }).filter(Boolean)

  if (!cards.length) return null

  const shown = showAll ? cards : cards.slice(0, PREVIEW_COUNT)

  return (
    <section className="mb-6">
      <MarcadorTitle aside="All tournaments">Leaders</MarcadorTitle>
      <MarcadorList>
        {shown.map(({ award, winner, ranked }, i) => (
          <MarcadorStatRow
            key={award.id}
            label={award.title}
            name={winner.name}
            value={winner.value}
            unit={award.valueLabel}
            tone={award.funny ? 'error' : undefined}
            last={i === shown.length - 1}
            onClick={() => setActiveAward({ award, ranked })}
          />
        ))}
      </MarcadorList>
      {cards.length > PREVIEW_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll(v => !v)}
          className="mt-1 h-11 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
        >
          {showAll ? 'Show less' : `See all ${cards.length}`}
        </button>
      )}

      <AwardRankingSheet
        open={!!activeAward}
        onClose={() => setActiveAward(null)}
        title={activeAward?.award?.title}
        tagline={activeAward?.award?.tagline}
        Icon={activeAward?.award?.Icon}
        funny={activeAward?.award?.funny}
        valueLabel={activeAward?.award?.valueLabel}
        secondaryLabel={activeAward?.award?.secondaryLabel}
        entries={activeAward?.ranked || []}
      />
    </section>
  )
}
