import { Trophy, Target, Zap, Shield, Hand, Send, Medal } from 'lucide-react'
import { formatDuration } from '../../lib/utils'
import { rankPlayersByStat, TOURNAMENT_RANKING_MIN_LEVELS } from '../../lib/tournamentStats'
import { AWARD_TAGLINES } from './awardCopy'
import { teamText } from '../../lib/teamDisplay'
import { MarcadorList, MarcadorStatRow, MarcadorEmpty } from '../Marcador'

/**
 * Tournament award + match-record sections, shared by TournamentStatsScreen
 * (completed tournaments) and the live Stats tab on TournamentDetail.
 */

// ─── Awards configuration ────────────────────────────────────────────────────
// Add a new award by appending an entry. `gateKey` + `minThreshold` filter out
// players that don't meet the qualifier (e.g. "Most Efficient Server" needs
// at least 10 serves before its win-rate is meaningful). An award card only
// shows once its leader reaches MIN_TO_SHOW (or the award's own `minToShow`),
// so nobody "wins" Ace King with a single ace.
const MIN_TO_SHOW = 3

const TOURNAMENT_AWARDS = [
  { id: 'top-scorer',      title: 'Top Scorer',          Icon: Trophy, statKey: 'points',      valueLabel: 'pts',
    tagline: AWARD_TAGLINES['top-scorer'] },
  { id: 'ace-king',        title: 'Ace King',            Icon: Target, statKey: 'aces',        valueLabel: 'aces',
    tagline: AWARD_TAGLINES['ace-king'] },
  { id: 'spike-machine',   title: 'Spike Machine',       Icon: Zap,    statKey: 'spikes',      valueLabel: 'spikes',
    tagline: AWARD_TAGLINES['spike-machine'] },
  { id: 'block-master',    title: 'Block Master',        Icon: Shield, statKey: 'blocks',      valueLabel: 'blocks',
    tagline: AWARD_TAGLINES['block-master'] },
  { id: 'tip-master',      title: 'Tip Master',          Icon: Hand,   statKey: 'tips',        valueLabel: 'tips',
    tagline: AWARD_TAGLINES['tip-master'] },
  { id: 'efficient-server',title: 'Most Efficient Server', Icon: Send, statKey: 'serveWinPct', valueLabel: '%',
    tagline: AWARD_TAGLINES['efficient-server'], minToShow: 0,
    minThreshold: 10, gateKey: 'serves', secondaryKey: 'serves', secondaryLabel: 'serves' },
  { id: 'mvp-race',        title: 'MVP Race',            Icon: Medal,  statKey: 'net',         valueLabel: 'net pts',
    tagline: AWARD_TAGLINES['mvp-race'], minToShow: 1 },
]

/** A list's empty state (MarcadorEmpty) inside the page padding. */
function EmptyLine({ title, children }) {
  return (
    <div className="px-4">
      <MarcadorEmpty title={title} text={children} />
    </div>
  )
}

export function Awards({ playerStats, leaguePlayers, scoringLevel, onSelectAward }) {
  const cards = TOURNAMENT_AWARDS.map(award => {
    const minLevel = TOURNAMENT_RANKING_MIN_LEVELS[award.statKey] ?? 3
    if (scoringLevel < minLevel) return null
    const ranked = rankPlayersByStat(playerStats, award.statKey, {
      leaguePlayers,
      minThreshold: award.minThreshold || 0,
      gateKey: award.gateKey,
      secondaryKey: award.secondaryKey,
    })
    if (!ranked.length) return null
    const winner = ranked[0]
    if (winner.value < (award.minToShow ?? MIN_TO_SHOW)) return null
    return { award, winner, ranked }
  }).filter(Boolean)

  if (!cards.length) {
    return <EmptyLine title="No awards yet">They show as matches are scored point by point.</EmptyLine>
  }

  return (
    <div className="px-4">
      <MarcadorList>
        {cards.map(({ award, winner, ranked }, i) => (
          <MarcadorStatRow
            key={award.id}
            label={award.title}
            name={winner.name}
            value={winner.value}
            unit={award.valueLabel}
            unitBelow
            tone={award.funny ? 'error' : undefined}
            last={i === cards.length - 1}
            onClick={() => onSelectAward({ award, ranked })}
          />
        ))}
      </MarcadorList>
    </div>
  )
}

export function MatchRecords({ records, tournament, players = [], onSelectRecord }) {
  if (!records) return <EmptyLine title="No records yet">They show once a match is played.</EmptyLine>

  const tName = id => teamText(tournament.teams, id, players)

  const { mostDominant, dominance, highestScoring, highScore, longestStreak, biggestComeback, longestGame, longestRally } = records

  const rows = [
    mostDominant && {
      key: 'dominant', label: 'Most dominant', match: mostDominant,
      name: `${tName(mostDominant.winner)} won`,
      note: `${mostDominant.score1}–${mostDominant.score2} · ${dominance} point gap`,
    },
    highestScoring && {
      key: 'high', label: 'Highest scoring', match: highestScoring,
      name: `${tName(highestScoring.team1)} vs ${tName(highestScoring.team2)}`,
      note: `${highestScoring.score1}–${highestScoring.score2} · ${highScore} points`,
    },
    longestStreak && {
      key: 'streak', label: 'Longest streak', match: longestStreak.match,
      name: tName(longestStreak.team === 1 ? longestStreak.match.team1 : longestStreak.match.team2),
      note: longestStreak.match.label, value: longestStreak.streak, unit: 'in a row',
    },
    biggestComeback && {
      key: 'comeback', label: 'Best comeback', match: biggestComeback.match,
      name: tName(biggestComeback.team),
      note: `Came back from ${biggestComeback.deficit} down · ${biggestComeback.match.label}`,
    },
    longestGame && {
      key: 'game', label: 'Longest game', match: longestGame.match,
      name: `${tName(longestGame.match.team1)} vs ${tName(longestGame.match.team2)}`,
      note: longestGame.match.label, value: formatDuration(longestGame.duration),
    },
    longestRally && {
      key: 'rally', label: 'Longest rally', match: longestRally.match,
      name: `${tName(longestRally.match.team1)} vs ${tName(longestRally.match.team2)}`,
      note: longestRally.match.label, value: formatDuration(longestRally.duration),
    },
  ].filter(Boolean)

  if (!rows.length) return <EmptyLine title="No records yet">They show once a match is played.</EmptyLine>

  return (
    <div className="px-4">
      <MarcadorList>
        {rows.map(({ key, match, label, ...r }, i) => (
          <MarcadorStatRow
            key={key}
            label={label}
            {...r}
            unitBelow
            last={i === rows.length - 1}
            onClick={() => onSelectRecord({ match, title: label })}
          />
        ))}
      </MarcadorList>
    </div>
  )
}
