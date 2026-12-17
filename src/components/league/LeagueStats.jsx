import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { computeLeagueInsights } from '../../lib/leagueInsights'
import { rankPlayersByStat } from '../../lib/tournamentStats'
import { LEAGUE_AWARDS, MIN_TO_SHOW } from './leagueAwards'
import AwardRankingSheet from '../stats/AwardRankingSheet'
import PlayerStatsSheet from './PlayerStatsSheet'
import MatchBreakdownSheet from '../stats/MatchBreakdownSheet'
import { getAllMatches } from '../../lib/tournament'
import { MarcadorTitle, MarcadorStatRow as StatRow, MarcadorEmpty } from '../Marcador'
import { useLeagueWithLogs } from '../../hooks/useLeagueLogs'
import StatsLoading from '../StatsLoading'

const PREVIEW = 4

// "Ana" · "Ana & Luis" · "Ana +2"
const tiedNames = names => (names.length > 2 ? `${names[0]} +${names.length - 1}` : names.join(' & '))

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
 * tournament, and all-time records, each as one short list. Highlights are
 * only what happened lately (last event, live event, current streak). Tapping
 * a row opens the player, the tournament, the award ranking or the match.
 */
export default function LeagueStats({ league: leanLeague, isGuest }) {
  const navigate = useNavigate()
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [activeRecord, setActiveRecord] = useState(null) // { match, tournament, title }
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
  // Opens the match in the same sheet as a match record inside a tournament
  const openMatch = (tid, matchId, title) => {
    const tournament = (league.tournaments || []).find(t => t.id === tid)
    const match = tournament && getAllMatches(tournament).find(m => m.id === matchId)
    if (match) setActiveRecord({ match, tournament, title })
  }

  const highlights = (insights.highlights || []).map(t => ({
    key: t.id,
    label: t.label,
    name: t.playerName,
    value: t.primary,
    unit: t.unit,
    note: t.note,
    onClick: t.tournamentId
      ? () => navigate(`/league/${league.id}/tournament/${t.tournamentId}`)
      : () => openPlayer(t.playerId),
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
  // Most tournaments won, every holder named ("Thomas & Albaro")
  const titles = insights.champions?.titles || []
  const topTitles = titles.filter(t => t.titles === titles[0]?.titles)
  const records = [
    rec.biggestBlowout && {
      key: 'blowout',
      label: 'Biggest blowout',
      name: rec.biggestBlowout.winnerLabel,
      value: `${rec.biggestBlowout.winnerScore}–${rec.biggestBlowout.loserScore}`,
      note: `beat ${rec.biggestBlowout.loserLabel} · ${rec.biggestBlowout.tournamentName}`,
      onClick: () => openMatch(rec.biggestBlowout.tournamentId, rec.biggestBlowout.matchId, 'Biggest blowout'),
    },
    rec.closestMatch && {
      key: 'closest',
      label: 'Closest match',
      name: rec.closestMatch.winnerLabel,
      value: `${rec.closestMatch.winnerScore}–${rec.closestMatch.loserScore}`,
      note: `beat ${rec.closestMatch.loserLabel} · ${rec.closestMatch.tournamentName}`,
      onClick: () => openMatch(rec.closestMatch.tournamentId, rec.closestMatch.matchId, 'Closest match'),
    },
    rec.bestStreak && {
      key: 'streak',
      label: 'Longest win streak',
      name: rec.bestStreak.name,
      value: rec.bestStreak.streak,
      unit: 'wins',
      onClick: () => openPlayer(rec.bestStreak.playerId),
    },
    topTitles.length > 0 && {
      key: 'titles',
      label: 'Most titles',
      name: tiedNames(topTitles.map(t => t.name)),
      value: topTitles[0].titles,
      unit: topTitles[0].titles === 1 ? 'title' : 'titles',
      onClick: () => openPlayer(topTitles[0].playerId),
    },
    rec.bestSingleMatch && {
      key: 'single',
      label: 'Best single match',
      name: rec.bestSingleMatch.name,
      value: rec.bestSingleMatch.points,
      unit: 'pts',
      note: `vs ${rec.bestSingleMatch.opponentLabel} · ${rec.bestSingleMatch.tournamentName}`,
      onClick: () => openMatch(rec.bestSingleMatch.tournamentId, rec.bestSingleMatch.matchId, 'Best single match'),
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

      <MatchBreakdownSheet
        open={!!activeRecord}
        onClose={() => setActiveRecord(null)}
        match={activeRecord?.match}
        tournament={activeRecord?.tournament}
        leaguePlayers={players}
        recordTitle={activeRecord?.title}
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
