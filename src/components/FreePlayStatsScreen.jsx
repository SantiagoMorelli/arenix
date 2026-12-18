import { useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { formatDuration, getMatchDuration, getLongestRally } from '../lib/utils'
import { calcOverallStandings, calcPlayerStandings } from '../lib/standings'
import { describeTeam } from '../lib/teamDisplay'
import { useAuth } from '../contexts/AuthContext'
import { SectionLabelWithHelp, HelpDiscoveryHint, HelpInlineButton, InfoPanel } from './stats/StatInfo'
import { EXPLANATIONS } from './stats/explanations'
import { AWARD_TAGLINES } from './stats/awardCopy'
import StandingsLegend from './stats/StandingsLegend'
import { rankingOrder } from '../lib/rankingOrder'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { MarcadorList, MarcadorStatRow, MarcadorRow, MarcadorExpandRow, MarcadorFigure, MarcadorEmpty, MarcadorMenu } from './Marcador'
import { TeamsRankingTable } from './freeplay/RankingTables'

/**
 * FreePlayStatsScreen — the end of a free play session in the Marcador
 * style. Key figures first: the winners (orange card), the best players and
 * the awards. The full team table, every player's numbers and the match
 * records are one tap away, each in its own view. Explanations sit in the
 * ⋯ menu, like on the match stats.
 */

// Large screens. Full-width bars keep their background and pad their content
// into the same column as the body (728px on tablets, DESK width on laptops).
const BAR_PAD = 'md:px-[max(1rem,calc((100%_-_728px)/2))] lg:px-[max(2rem,calc((100%_-_1136px)/2))]'
// Body column (sections keep their own px-4).
const BODY_COL = 'md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-4'

const HERO_TEXT = 'text-[#0F1923]' // dark text on the orange card, both modes
const ORDINAL = ['1st', '2nd', '3rd']
const ordinal = n => ORDINAL[n - 1] || `${n}th`

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Map free-play games → generic match shape used by stats helpers */
function getAllSessionMatches(session) {
  return (session.games || [])
    .filter(g => g.played)
    .map((g, i) => {
      const useSets = (g.setsPerMatch || 1) > 1
      const won1 = (g.sets || []).filter(s => s.winner === 1).length
      const won2 = (g.sets || []).filter(s => s.winner === 2).length
      return {
        id:     g.id,
        team1:  g.team1Id,
        team2:  g.team2Id,
        score1: useSets ? won1 : (g.score1 ?? 0),
        score2: useSets ? won2 : (g.score2 ?? 0),
        winner: g.winnerId,
        played: true,
        log:    g.log  || [],
        sets:   g.sets || [],
        label:  `Match ${i + 1}`,
      }
    })
}

function computePlayerStats(allMatches) {
  const stats = {}
  for (const m of allMatches) {
    if (!m.played || !m.log?.length) continue
    for (const entry of m.log) {
      if (entry.scoringPlayerId) {
        const pid = entry.scoringPlayerId
        if (!stats[pid]) stats[pid] = { points: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, errors: 0 }
        stats[pid].points++
        if (entry.pointType === 'ace')   stats[pid].aces++
        if (entry.pointType === 'spike') stats[pid].spikes++
        if (entry.pointType === 'block') stats[pid].blocks++
        if (entry.pointType === 'tip')   stats[pid].tips++
      }
      if (entry.errorPlayerId) {
        const pid = entry.errorPlayerId
        if (!stats[pid]) stats[pid] = { points: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, errors: 0 }
        stats[pid].errors++
      }
    }
  }
  return stats
}

function computeMatchRecords(allMatches) {
  const played = allMatches.filter(m => m.played && m.team1 && m.team2)
  if (!played.length) return null

  let mostDominant = null, dominance = -1
  let highestScoring = null, highScore = -1
  let longestStreak = null, streak = 0
  let biggestComeback = null, maxComeback = 0

  for (const m of played) {
    const diff  = Math.abs(m.score1 - m.score2)
    const total = m.score1 + m.score2

    if (diff > dominance) { dominance = diff; mostDominant = m }
    if (total > highScore) { highScore = total; highestScoring = m }

    if (m.log?.length) {
      for (const entry of m.log) {
        if ((entry.streak || 0) > streak) {
          streak = entry.streak
          longestStreak = { match: m, streak: entry.streak, team: entry.team }
        }
      }

      const setNums = [...new Set(m.log.map(e => e.setNum))]
      for (const sn of setNums) {
        const entries = m.log.filter(e => e.setNum === sn).sort((a, b) => a.pointNum - b.pointNum)
        if (!entries.length) continue
        const last = entries[entries.length - 1]
        const setWinner = last.t1 > last.t2 ? 1 : 2

        let maxDeficit = 0
        for (const e of entries) {
          const deficit = setWinner === 1 ? e.t2 - e.t1 : e.t1 - e.t2
          if (deficit > maxDeficit) maxDeficit = deficit
        }
        if (maxDeficit > maxComeback) {
          maxComeback = maxDeficit
          biggestComeback = { match: m, team: setWinner === 1 ? m.team1 : m.team2, deficit: maxDeficit }
        }
      }
    }
  }

  let longestGame = null, longestGameDuration = 0
  let longestRallyRecord = null, longestRallyDuration = 0

  for (const m of played) {
    if (!m.log?.length) continue
    const dur = getMatchDuration(m.log)
    if (dur != null && dur > longestGameDuration) {
      longestGameDuration = dur
      longestGame = { match: m, duration: dur }
    }
    const rally = getLongestRally(m.log)
    if (rally != null && rally > longestRallyDuration) {
      longestRallyDuration = rally
      longestRallyRecord = { match: m, duration: rally }
    }
  }

  return { mostDominant, dominance, highestScoring, highScore, longestStreak, biggestComeback, longestGame, longestRally: longestRallyRecord }
}

// ─── Small pieces ─────────────────────────────────────────────────────────────

/** Title of a detail view with its "What's this?" note in help mode. */
function ViewTitle({ title, helpMode, explanation }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="px-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h2 className="m-0 font-display font-normal text-[34px] leading-none text-text">{title}</h2>
        <HelpInlineButton helpMode={helpMode} open={open} onToggle={() => setOpen(o => !o)} />
      </div>
      <InfoPanel open={helpMode && open}>{explanation}</InfoPanel>
    </div>
  )
}

/** Winners: the top team on the orange card, 2nd and 3rd under it. */
function WinnersCard({ rows, teamInfo }) {
  const [first, second, third] = rows
  const champ = teamInfo(first.id)
  return (
    <div className={`rounded-[18px] bg-accent ${HERO_TEXT} px-[18px] pt-4 pb-4 flex flex-col gap-1.5`}>
      <span className="text-[12px] font-bold tracking-[0.08em] uppercase">Session winners</span>
      <span className="font-display text-[40px] leading-none">{champ.title}</span>
      <span className="text-[14px] font-semibold">
        {[champ.subtitle, `${first.wins}–${first.losses}`, `${first.pd > 0 ? '+' : ''}${first.pd} points`].filter(Boolean).join(' · ')}
      </span>
      {(second || third) && (
        <span className="mt-2 pt-2 border-t border-[#0F1923]/20 flex flex-col gap-0.5 text-[14px] font-semibold">
          {[second, third].filter(Boolean).map((r, i) => (
            <span key={r.id} className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-[20px] leading-none">{i + 2}</span>
              <span className="truncate flex-1">{teamInfo(r.id).title}</span>
              <span className="shrink-0">{r.wins}–{r.losses}</span>
            </span>
          ))}
        </span>
      )}
    </div>
  )
}

/** Awards for live-scored stats (needs 3 or more before it counts). */
function useAwards(playerStats) {
  return useMemo(() => {
    const entries = Object.entries(playerStats)
    const best = (key) => {
      if (!entries.length) return null
      const [pid, val] = entries.reduce((b, cur) => cur[1][key] > b[1][key] ? cur : b)
      // Need a few before it counts as an award (one ace isn't "Ace King").
      return val[key] >= 3 ? { pid, value: val[key] } : null
    }
    return [
      { key: 'points', title: 'Top Scorer',    tagline: AWARD_TAGLINES['top-scorer'],    unit: 'pts' },
      { key: 'aces',   title: 'Ace King',      tagline: AWARD_TAGLINES['ace-king'],      unit: 'aces' },
      { key: 'spikes', title: 'Spike Machine', tagline: AWARD_TAGLINES['spike-machine'], unit: 'spikes' },
      { key: 'blocks', title: 'Block Master',  tagline: AWARD_TAGLINES['block-master'],  unit: 'blocks' },
    ].map(a => ({ ...a, win: best(a.key) })).filter(a => a.win)
  }, [playerStats])
}

// ─── Main export ──────────────────────────────────────────────────────────────
export default function FreePlayStatsScreen({ session, onClose }) {
  const [view, setView] = useState('main') // 'main' | 'standings' | 'players' | 'records'
  const [tbOptions] = useState({ tieBreakerMode: 'id', seedMap: {}, drawMap: {} })
  const [helpMode, setHelpMode] = useState(false)
  const [helpHintSeen, setHelpHintSeen] = useLocalStorage('arenix-help-hint-seen', false)
  const { session: authSession } = useAuth()

  const allMatches = useMemo(() => getAllSessionMatches(session), [session])

  // Adapt teams: add `players` alias expected by calcOverallStandings
  const teamsForStandings = useMemo(
    () => (session.teams || []).map(t => ({ ...t, players: t.playerIds || [] })),
    [session.teams]
  )

  const standings   = useMemo(
    () => calcOverallStandings(teamsForStandings, allMatches, session.players || [], tbOptions),
    [teamsForStandings, allMatches, session.players, tbOptions]
  )
  const playerStats = useMemo(() => computePlayerStats(allMatches), [allMatches])
  const records     = useMemo(() => computeMatchRecords(allMatches), [allMatches])
  const awards      = useAwards(playerStats)

  // Player ranking: merge W/L from calcPlayerStandings with live stats, sort by wins → win% → points → name
  const playerRanking = useMemo(() => {
    const base = calcPlayerStandings(teamsForStandings, allMatches, session.players || [])
    return base.map(p => {
      const live = playerStats[p.id] || { points: 0, aces: 0, spikes: 0, blocks: 0, tips: 0, errors: 0 }
      const games = p.wins + p.losses
      const winPct = games > 0 ? p.wins / games : 0
      return { ...p, winPct, points: live.points, aces: live.aces, spikes: live.spikes, blocks: live.blocks, tips: live.tips, errors: live.errors }
    }).sort((a, b) =>
      b.wins - a.wins ||
      b.winPct - a.winPct ||
      b.points - a.points ||
      a.name.localeCompare(b.name)
    )
  }, [teamsForStandings, allMatches, session.players, playerStats])

  // The viewer, when their account is linked to a player of the session.
  const viewerId   = authSession?.user?.id
  const myPlayerId = viewerId ? (session.players || []).find(p => p.userId && p.userId === viewerId)?.id ?? null : null
  const myTeamId   = myPlayerId ? (session.teams || []).find(t => (t.playerIds || []).includes(myPlayerId))?.id ?? null : null
  const myPlace    = myPlayerId ? playerRanking.findIndex(r => r.id === myPlayerId) + 1 : 0

  const teamInfo   = id => describeTeam(teamsForStandings.find(t => t.id === id), session.players || [])
  const playerName = pid => (session.players || []).find(p => p.id === pid)?.name || 'Unknown'
  const tName      = id => teamInfo(id).title
  // The big number on a player line is W–L, so the note carries the rest.
  const winLine    = r => `${Math.round(r.winPct * 100)}% won`

  const anyPlayed = allMatches.length > 0

  // ── Match records as scoreboard lines ──
  const recordRows = []
  if (records) {
    const { mostDominant, dominance, highestScoring, highScore, longestStreak, biggestComeback, longestGame, longestRally } = records
    if (mostDominant) recordRows.push({ label: 'Most dominant', name: `${tName(mostDominant.winner)} won`, note: `${mostDominant.score1}–${mostDominant.score2} · ${mostDominant.label}`, value: dominance, unit: 'pt gap' })
    if (highestScoring) recordRows.push({ label: 'Highest scoring', name: `${tName(highestScoring.team1)} vs ${tName(highestScoring.team2)}`, note: `${highestScoring.score1}–${highestScoring.score2} · ${highestScoring.label}`, value: highScore, unit: 'pts' })
    if (longestStreak) recordRows.push({ label: 'Longest streak', name: tName(longestStreak.team === 1 ? longestStreak.match.team1 : longestStreak.match.team2), note: longestStreak.match.label, value: longestStreak.streak, unit: 'in a row' })
    if (biggestComeback) recordRows.push({ label: 'Best comeback', name: `${tName(biggestComeback.team)} came back`, note: `Down ${biggestComeback.deficit} in a set · ${biggestComeback.match.label}`, value: biggestComeback.deficit, unit: 'pts down' })
    // Durations read as m:ss, so no unit after them.
    if (longestGame) recordRows.push({ label: 'Longest game', name: `${tName(longestGame.match.team1)} vs ${tName(longestGame.match.team2)}`, note: longestGame.match.label, value: formatDuration(longestGame.duration) })
    if (longestRally) recordRows.push({ label: 'Longest rally', name: `${tName(longestRally.match.team1)} vs ${tName(longestRally.match.team2)}`, note: longestRally.match.label, value: formatDuration(longestRally.duration) })
  }

  const VIEW_TITLES = { standings: 'Final standings', players: 'Player rankings', records: 'Match records' }

  // ── Player lines (top 3, plus the viewer when lower) ──
  const topPlayers = playerRanking.slice(0, 3)
  const showMe = myPlace > 3

  return (
    <div className="absolute inset-0 z-[110] bg-bg flex flex-col overflow-hidden">

      {/* Header: back (to the session, or from a detail view to the results) */}
      <div className={`flex-shrink-0 px-4 pt-1 pb-4 bg-bg ${BAR_PAD}`}>
        <div className="flex items-center justify-between h-11">
          {view === 'main' ? (
            <button
              onClick={onClose}
              className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text"
              aria-label="Back"
            >
              <ChevronLeft size={26} strokeWidth={2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setView('main')}
              className="h-11 -ml-1.5 flex items-center gap-0.5 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
            >
              <ChevronLeft size={20} /> Results
            </button>
          )}
          <MarcadorMenu
            ariaLabel="More options"
            className="-mr-2"
            items={[{
              label: helpMode ? 'Hide explanations' : 'Explain the stats',
              onClick: () => { setHelpMode(v => !v); setHelpHintSeen(true) },
            }]}
          />
        </div>
        {view === 'main' && (
          <>
            <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">Session complete</div>
            <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text break-words">{session.name || 'Free play'}</h1>
          </>
        )}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto pb-8">
        <div className={BODY_COL}>

        <div className="px-4">
          <HelpDiscoveryHint
            show={!helpHintSeen}
            onDismiss={() => setHelpHintSeen(true)}
            text="New to volleyball stats? Open ⋯ at the top and pick Explain the stats."
          />
        </div>

        {/* ═══ Main: key figures ═══ */}
        {view === 'main' && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-x-2 xl:gap-x-4 lg:items-start">
            <div>
              {/* Winners: the orange card says "Session winners" itself, so no
                  section title over it (its note shows in help mode). */}
              <section className="px-4 mb-6">
                <InfoPanel open={helpMode}>{EXPLANATIONS.podium}</InfoPanel>
                {anyPlayed && standings.length ? (
                  <WinnersCard rows={standings} teamInfo={teamInfo} />
                ) : (
                  <MarcadorEmpty title="No matches played" text="Play a match to get a winner." />
                )}
              </section>

              {/* Best players */}
              {anyPlayed && topPlayers.length > 0 && (
                <section className="px-4 mb-6">
                  <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.playerPodium}>Best players</SectionLabelWithHelp>
                  <MarcadorList>
                    {topPlayers.map((r, i) => (
                      <MarcadorStatRow
                        key={r.id}
                        label={i === 0 ? 'Player of the session' : ordinal(i + 1)}
                        name={r.id === myPlayerId ? `${r.name} (you)` : r.name}
                        note={[winLine(r), r.points > 0 ? `${r.points} pts scored` : null].filter(Boolean).join(' · ')}
                        value={`${r.wins}–${r.losses}`}
                        last={i === topPlayers.length - 1 && !showMe}
                      />
                    ))}
                    {showMe && (
                      <MarcadorStatRow
                        label={`You · ${ordinal(myPlace)}`}
                        name={playerRanking[myPlace - 1].name}
                        note={winLine(playerRanking[myPlace - 1])}
                        value={`${playerRanking[myPlace - 1].wins}–${playerRanking[myPlace - 1].losses}`}
                        last
                      />
                    )}
                  </MarcadorList>
                </section>
              )}
            </div>

            <div>
              {/* Awards */}
              <section className="px-4 mb-6">
                <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.playerAwards}>Awards</SectionLabelWithHelp>
                {awards.length ? (
                  <MarcadorList>
                    {awards.map((a, i) => (
                      <MarcadorStatRow
                        key={a.title}
                        label={a.title}
                        name={playerName(a.win.pid)}
                        note={a.tagline}
                        value={a.win.value}
                        unit={a.unit}
                        last={i === awards.length - 1}
                      />
                    ))}
                  </MarcadorList>
                ) : (
                  <MarcadorEmpty title="No awards yet" text="Awards need matches scored point by point." />
                )}
              </section>

              {/* Details, one tap away */}
              <section className="px-4 mb-6">
                <div className="flex flex-col border-b border-line">
                  <MarcadorRow label="Final standings" aside={standings.length ? `${standings.length} teams` : null} onClick={() => setView('standings')} />
                  <MarcadorRow label="Player rankings" aside={playerRanking.length ? `${playerRanking.length} players` : null} onClick={() => setView('players')} />
                  <MarcadorRow label="Match records" aside={recordRows.length || null} onClick={() => setView('records')} />
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ═══ Final standings ═══ */}
        {view === 'standings' && (
          <div className="lg:max-w-[760px]">
            <ViewTitle title={VIEW_TITLES.standings} helpMode={helpMode} explanation={EXPLANATIONS.finalStandings} />
            <div className="px-4">
              {standings.length ? (
                <>
                  <TeamsRankingTable rows={standings} session={session} myTeamId={myTeamId} full />
                  <div className="mt-3 bg-surface rounded-[18px] overflow-hidden [&>div]:border-t-0">
                    <StandingsLegend order={rankingOrder('freeplay')} />
                  </div>
                </>
              ) : (
                <MarcadorEmpty title="No matches played" text="The table fills in as matches are played." />
              )}
            </div>
          </div>
        )}

        {/* ═══ Player rankings ═══ */}
        {view === 'players' && (
          <div className="lg:max-w-[760px]">
            <ViewTitle title={VIEW_TITLES.players} helpMode={helpMode} explanation={EXPLANATIONS.playerRankings} />
            <div className="px-4">
              {playerRanking.length ? (
                <MarcadorList>
                  {playerRanking.map((r, i) => (
                    <MarcadorExpandRow
                      key={r.id}
                      label={`${ordinal(i + 1)} · ${Math.round(r.winPct * 100)}% won${r.id === myPlayerId ? ' · You' : ''}`}
                      title={r.name}
                      value={`${r.wins}–${r.losses}`}
                      last={i === playerRanking.length - 1}
                    >
                      <div className="grid grid-cols-3 gap-y-4 gap-x-3 pt-1">
                        <MarcadorFigure value={r.points} label="Points" tone={r.id === myPlayerId ? 'accent' : undefined} />
                        <MarcadorFigure value={r.aces} label="Aces" />
                        <MarcadorFigure value={r.spikes} label="Spikes" />
                        <MarcadorFigure value={r.blocks} label="Blocks" />
                        <MarcadorFigure value={r.errors} label="Errors" tone={r.errors > 0 ? 'error' : undefined} />
                      </div>
                    </MarcadorExpandRow>
                  ))}
                </MarcadorList>
              ) : (
                <MarcadorEmpty title="No player data" text="Players show here once they're on a team." />
              )}
            </div>
          </div>
        )}

        {/* ═══ Match records ═══ */}
        {view === 'records' && (
          <div className="lg:max-w-[760px]">
            <ViewTitle title={VIEW_TITLES.records} helpMode={helpMode} explanation={EXPLANATIONS.matchRecords} />
            <div className="px-4">
              {recordRows.length ? (
                <MarcadorList>
                  {recordRows.map((r, i) => (
                    <MarcadorStatRow key={r.label} {...r} last={i === recordRows.length - 1} />
                  ))}
                </MarcadorList>
              ) : (
                <MarcadorEmpty title="No matches played" text="Records come from played matches." />
              )}
            </div>
          </div>
        )}

        </div>
      </div>
    </div>
  )
}
