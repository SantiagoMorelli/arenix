import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { computeLeagueInsights } from '../../lib/leagueInsights'
import { rankPlayersByStat } from '../../lib/tournamentStats'
import { LEAGUE_AWARDS, MIN_TO_SHOW } from './leagueAwards'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import PlayerStatsSheet from './PlayerStatsSheet'
import { MarcadorTitle, MarcadorStatRow as StatRow, MarcadorEmpty } from '../Marcador'
import { useLeagueWithLogs } from '../../hooks/useLeagueLogs'
import StatsLoading from '../StatsLoading'

const PREVIEW = 4

/** A card of StatRows with a "See all" toggle past PREVIEW rows. */
function StatList({ title, aside, rows }) {
  const [all, setAll] = useState(false)
  if (!rows.length) return null
  const shown = all ? rows : rows.slice(0, PREVIEW)
  return (
    <section className="mb-6">
      <MarcadorTitle aside={aside}>{title}</MarcadorTitle>
      <div className="bg-surface rounded-[18px] px-4">
        {shown.map(({ key, ...r }, i) => <StatRow key={key} {...r} unitBelow last={i === shown.length - 1} />)}
      </div>
      {rows.length > PREVIEW && (
        <button
          type="button"
          onClick={() => setAll(v => !v)}
          className="mt-1 h-11 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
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
 * opens the player, the full award ranking or the match of the record.
 */
export default function LeagueStats({ league: leanLeague, isGuest }) {
  const navigate = useNavigate()
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [activeAward, setActiveAward] = useState(null)

  // Leaders, records and highlights read the point logs of every tournament
  const { league } = useLeagueWithLogs(leanLeague)
  const insights = useMemo(() => (league ? computeLeagueInsights(league) : null), [league])
  if (!insights) return <StatsLoading />
  const players  = league.players || []
  const openPlayer = pid => {
    const p = players.find(pl => pl.id === pid)
    if (p) setSheetPlayer(p)
  }
  // Opens the tournament with that match's details on top
  const openMatch = (tid, matchId) => navigate(`/league/${league.id}/tournament/${tid}`, {
    state: { tab: 'matches', openMatchId: matchId },
  })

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
      note: `beat ${rec.biggestBlowout.loserLabel} · ${rec.biggestBlowout.tournamentName}`,
      onClick: () => openMatch(rec.biggestBlowout.tournamentId, rec.biggestBlowout.matchId),
    },
    rec.closestMatch && {
      key: 'closest',
      label: 'Closest match',
      name: rec.closestMatch.winnerLabel,
      value: `${rec.closestMatch.winnerScore}–${rec.closestMatch.loserScore}`,
      note: `beat ${rec.closestMatch.loserLabel} · ${rec.closestMatch.tournamentName}`,
      onClick: () => openMatch(rec.closestMatch.tournamentId, rec.closestMatch.matchId),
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
      note: `vs ${rec.bestSingleMatch.opponentLabel} · ${rec.bestSingleMatch.tournamentName}`,
      onClick: () => openMatch(rec.bestSingleMatch.tournamentId, rec.bestSingleMatch.matchId),
    },
  ].filter(Boolean)

  const empty = !highlights.length && !leaders.length && !records.length

  return (
    <>
      {empty && <MarcadorEmpty title="No stats yet" text="Records and leaders show up once matches are played." />}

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
