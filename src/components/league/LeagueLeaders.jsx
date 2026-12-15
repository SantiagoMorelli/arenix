import { useState } from 'react'
import {
  Trophy, Target, Zap, Shield, Hand, Send, Medal, ChevronRight,
} from 'lucide-react'
import SectionTitle from '../tournament/SectionTitle'
import { rankPlayersByStat } from '../../lib/tournamentStats'
import { AWARD_TAGLINES } from '../stats/awardCopy'
import AwardRankingSheet from '../stats/AwardRankingSheet'

// Same award identities as the tournament stats screen so players recognize
// them, but ranked over every tournament in the league (completed and live).
// A card only shows once its leader reaches this many (see TournamentAwards).
const MIN_TO_SHOW = 3

const LEAGUE_AWARDS = [
  { id: 'top-scorer',       title: 'Top Scorer',            Icon: Trophy, statKey: 'points',      valueLabel: 'pts',
    tagline: AWARD_TAGLINES['top-scorer'] },
  { id: 'spike-machine',    title: 'Spike Machine',         Icon: Zap,    statKey: 'spikes',      valueLabel: 'spikes',
    tagline: AWARD_TAGLINES['spike-machine'] },
  { id: 'ace-king',         title: 'Ace King',              Icon: Target, statKey: 'aces',        valueLabel: 'aces',
    tagline: AWARD_TAGLINES['ace-king'] },
  { id: 'block-master',     title: 'Block Master',          Icon: Shield, statKey: 'blocks',      valueLabel: 'blocks',
    tagline: AWARD_TAGLINES['block-master'] },
  { id: 'tip-master',       title: 'Tip Master',            Icon: Hand,   statKey: 'tips',        valueLabel: 'tips',
    tagline: AWARD_TAGLINES['tip-master'] },
  { id: 'efficient-server', title: 'Most Efficient Server', Icon: Send,   statKey: 'serveWinPct', valueLabel: '%',
    tagline: AWARD_TAGLINES['efficient-server'], minToShow: 0,
    minThreshold: 10, gateKey: 'serves', secondaryKey: 'serves', secondaryLabel: 'serves' },
  { id: 'mvp-race',         title: 'MVP Race',              Icon: Medal,  statKey: 'net',         valueLabel: 'net pts',
    tagline: AWARD_TAGLINES['mvp-race'], minToShow: 1 },
]

/**
 * LeagueLeaders — cumulative award leaderboards across every tournament in
 * the league, live ones included. Tapping a card opens the full ranking.
 * Renders nothing when no tournament has per-player point logs yet.
 */
// Cards shown before "See all", so the Ranking tab stays short.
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

  return (
    <>
      <SectionTitle aside="All tournaments">League Leaders</SectionTitle>

      <div className="grid grid-cols-2 gap-2.5 mb-2">
        {(showAll ? cards : cards.slice(0, PREVIEW_COUNT)).map(({ award, winner, ranked }) => {
          const { Icon, funny } = award
          return (
            <button
              key={award.id}
              type="button"
              onClick={() => setActiveAward({ award, ranked })}
              className="w-full text-left bg-surface rounded-[18px] border-0 p-4 flex flex-col gap-1 cursor-pointer hover:bg-alt transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${funny ? 'bg-error/15 text-error' : 'bg-accent/15 text-accent'}`}>
                  <Icon size={18} />
                </span>
                <ChevronRight size={16} className="text-dim" />
              </div>
              <div className="text-[13px] font-medium text-dim leading-tight">{award.title}</div>
              <div className="text-[16px] font-semibold text-text leading-tight truncate">{winner.name}</div>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className={`font-display text-[26px] leading-none ${funny ? 'text-error' : 'text-accent'}`}>
                  {winner.value}
                </span>
                <span className="text-[13px] text-dim">{award.valueLabel}</span>
              </div>
            </button>
          )
        })}
      </div>
      {cards.length > PREVIEW_COUNT ? (
        <button
          type="button"
          onClick={() => setShowAll(v => !v)}
          className="w-full h-11 mb-6 rounded-xl border-0 bg-surface text-accent text-[15px] font-semibold cursor-pointer hover:bg-alt transition-colors"
        >
          {showAll ? 'Show less' : `See all ${cards.length}`}
        </button>
      ) : (
        <div className="text-[13px] text-dim text-center mb-6">
          Tap an award to see the full ranking
        </div>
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
    </>
  )
}
