import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { computeLeagueInsights } from '../../lib/leagueInsights'
import { rankPlayersByStat } from '../../lib/tournamentStats'
import { LEAGUE_AWARDS, MIN_TO_SHOW } from './leagueAwards'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import PlayerStatsSheet from './PlayerStatsSheet'
import { MarcadorTitle } from '../Marcador'

const PREVIEW = 4

/**
 * One scoreboard line: a small label, who holds it and the big number.
 * Used for highlights, leaders and records alike.
 */
function StatRow({ label, name, value, unit, note, last, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${last ? '' : 'border-b border-line'}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</span>
        <span className="text-[16px] font-semibold text-text truncate">{name}</span>
        {note && <span className="text-[13px] text-dim truncate">{note}</span>}
      </span>
      {value != null && (
        <span className="shrink-0 flex items-baseline gap-1">
          <span className="font-display text-[30px] leading-none text-accent">{value}</span>
          {unit && <span className="text-[13px] text-dim">{unit}</span>}
        </span>
      )}
      <ChevronRight size={18} className="text-dim shrink-0" />
    </button>
  )
}

/** A card of StatRows with a "See all" toggle past PREVIEW rows. */
function StatList({ title, aside, rows }) {
  const [all, setAll] = useState(false)
  if (!rows.length) return null
  const shown = all ? rows : rows.slice(0, PREVIEW)
  return (
    <section className="mb-6">
      <MarcadorTitle aside={aside}>{title}</MarcadorTitle>
      <div className="bg-surface rounded-[18px] px-4">
        {shown.map(({ key, ...r }, i) => <StatRow key={key} {...r} last={i === shown.length - 1} />)}
      </div>
      {rows.length > PREVIEW && (
        <button
          type="button"
          onClick={() => setAll(v => !v)}
          className="mt-2 h-10 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
        >
          {all ? 'Show less' : `See all ${rows.length}`}
        </button>
      )}
    </section>
  )
}

/**
 * League stats in the Marcador style: highlights, award leaders over every
 * tournament, and all-time records, each as one short list. Tapping a row
 * opens the player, the full award ranking or the tournament.
 */
export default function LeagueStats({ league, isGuest }) {
  const navigate = useNavigate()
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [activeAward, setActiveAward] = useState(null)

  const insights = useMemo(() => computeLeagueInsights(league), [league])
  const players  = league.players || []
  const openPlayer = pid => {
    const p = players.find(pl => pl.id === pid)
    if (p) setSheetPlayer(p)
  }
  const openTournament = tid => navigate(`/league/${league.id}/tournament/${tid}`)

  const highlights = (insights.highlights || []).map(t => ({
    key: t.id,
    label: t.label,
    name: t.playerName,
    value: t.primary,
    note: t.secondary,
    onClick: () => openPlayer(t.playerId),
  }))

  const leaders = LEAGUE_AWARDS.map(award => {
    const ranked = rankPlayersByStat(insights.leaderStats, award.statKey, {
      leaguePlayers: players,
      minThreshold: award.minThreshold || 0,
      gateKey: award.gateKey,
      secondaryKey: award.secondaryKey,
    })
    if (!ranked.length || ranked[0].value < (award.minToShow ?? MIN_TO_SHOW)) return null
    return {
      key: award.id,
      label: award.title,
      name: ranked[0].name,
      value: ranked[0].value,
      unit: award.valueLabel,
      onClick: () => setActiveAward({ award, ranked }),
    }
  }).filter(Boolean)

  const rec = insights.records || {}
  const records = [
    rec.biggestBlowout && {
      key: 'blowout',
      label: 'Biggest blowout',
      name: rec.biggestBlowout.winnerLabel,
      value: `${rec.biggestBlowout.winnerScore}–${rec.biggestBlowout.loserScore}`,
      note: rec.biggestBlowout.tournamentName,
      onClick: () => openTournament(rec.biggestBlowout.tournamentId),
    },
    rec.closestMatch && {
      key: 'closest',
      label: 'Closest match',
      name: `${rec.closestMatch.team1Label} vs ${rec.closestMatch.team2Label}`,
      value: `${rec.closestMatch.score1}–${rec.closestMatch.score2}`,
      note: rec.closestMatch.tournamentName,
      onClick: () => openTournament(rec.closestMatch.tournamentId),
    },
    rec.bestStreak && {
      key: 'streak',
      label: 'Longest win streak',
      name: rec.bestStreak.name,
      value: rec.bestStreak.streak,
      unit: 'wins',
      onClick: () => openPlayer(rec.bestStreak.playerId),
    },
    rec.bestSingleMatch && {
      key: 'single',
      label: 'Best single match',
      name: rec.bestSingleMatch.name,
      value: rec.bestSingleMatch.points,
      unit: 'pts',
      note: rec.bestSingleMatch.tournamentName,
      onClick: () => openPlayer(rec.bestSingleMatch.playerId),
    },
  ].filter(Boolean)

  const empty = !highlights.length && !leaders.length && !records.length

  return (
    <>
      {empty && <div className="text-[15px] text-dim text-center py-8">Stats show up once matches are played</div>}

      <StatList title="Highlights" rows={highlights} />
      <StatList title="Leaders" aside="All tournaments" rows={leaders} />
      <StatList title="Records" aside="All time" rows={records} />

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

      <PlayerStatsSheet
        open={!!sheetPlayer}
        onClose={() => setSheetPlayer(null)}
        player={sheetPlayer}
        league={league}
        insights={insights}
        isGuest={isGuest}
      />
    </>
  )
}
