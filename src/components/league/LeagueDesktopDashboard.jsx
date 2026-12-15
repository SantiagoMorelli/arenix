/**
 * LeagueDesktopDashboard — the league "Overview" composed for wide screens.
 *
 * The phone feed stacks everything in one scrolling column. On a desktop the
 * same information is laid out like a broadcast board so it can be read at a
 * glance: the live tournament (table + what's next) across the top, the full
 * ranking as a real table, and a side column with the viewer's position,
 * highlights, tournaments and the latest results.
 *
 * Pure presentation: it reuses the insight engine, sheets and components the
 * mobile RankingsTab uses. Rendered by LeagueDetail only from `lg` up.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Flame, TrendingUp, Percent, Sigma, Trophy, Zap, Crown,
  ArrowUp, ArrowDown, ChevronRight, Plus,
} from 'lucide-react'
import { computeLeagueInsights, computeRankMovement, getTournamentPodium, buildActivityFeed } from '../../lib/leagueInsights'
import { calcOverallStandings, getAllMatches } from '../../lib/tournament'
import { playerAvatarStyle, playerInitials } from '../../lib/utils'
import EloSparkline from './EloSparkline'
import PlayerStatsSheet from './PlayerStatsSheet'
import LeagueLeaders from './LeagueLeaders'
import LeagueRecords from './LeagueRecords'

const HIGHLIGHT_ICONS = {
  hotHand: Zap, onFire: Flame, bestWinPct: Percent,
  mostImproved: TrendingUp, pointDiff: Sigma, mostTitles: Trophy,
}

const isLive = t => t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)

function formatDate(val) {
  if (!val) return ''
  const d = typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)
    ? new Date(...val.split('-').map((n, i) => (i === 1 ? n - 1 : +n)))
    : new Date(val)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/* ─── Small building blocks ──────────────────────────────────────────────── */

function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`bg-surface border border-line rounded-[16px] ${className}`}>
      {title && (
        <header className="flex items-center justify-between px-5 pt-4 pb-3">
          <h2 className="font-display text-[22px] leading-none tracking-[1px] text-text m-0">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

function Avatar({ player }) {
  const label = player.displayName || player.name
  return (
    <span
      className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[12px] font-semibold text-white shrink-0"
      style={playerAvatarStyle(player.id || player.name)}
    >
      {playerInitials(label)}
    </span>
  )
}

function FormDots({ last5 = [] }) {
  if (!last5.length) return <span className="text-dim text-[12px]">—</span>
  return (
    <span className="inline-flex gap-1" aria-label={`Last ${last5.length}: ${last5.join(' ')}`}>
      {last5.map((r, i) => (
        <span key={i} className={`w-[7px] h-[7px] rounded-full ${r === 'W' ? 'bg-success' : 'bg-error/70'}`} />
      ))}
    </span>
  )
}

/* ─── Live tournament band ───────────────────────────────────────────────── */

function LiveTournamentBand({ league, tournament, onOpen }) {
  const players = league.players || []
  const all     = getAllMatches(tournament)
  const played  = all.filter(m => m.played)
  const next    = all.filter(m => !m.played).slice(0, 4)
  const recent  = [...played].reverse().slice(0, Math.max(0, 5 - next.length))
  const rows    = calcOverallStandings(tournament.teams || [], all, players).slice(0, 6)
  const pct     = all.length ? Math.round((played.length / all.length) * 100) : 0
  const teamName = id => (tournament.teams || []).find(t => t.id === id)?.name || 'TBD'

  return (
    <section className="relative overflow-hidden rounded-[18px] border border-success/35 bg-gradient-to-br from-success/[0.09] via-surface to-surface">
      <div className="flex items-center gap-4 px-6 pt-5 pb-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-success bg-success/15 px-2.5 py-1 rounded-md">
          <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" /> LIVE
        </span>
        <h2 className="font-display text-[34px] leading-none tracking-[1px] text-text m-0 truncate">{tournament.name}</h2>
        <div className="ml-auto flex items-center gap-4">
          <div className="w-44">
            <div className="flex justify-between text-[11px] text-dim mb-1">
              <span>{played.length} of {all.length} matches</span><span>{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-alt overflow-hidden">
              <div className="h-full bg-success rounded-full transition-[width]" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <button
            onClick={onOpen}
            className="h-10 px-4 rounded-[11px] bg-success text-white text-[13px] font-bold border-0 flex items-center gap-1.5 hover:bg-success/90 transition-colors"
          >
            Open tournament <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[1.35fr_1fr] gap-px bg-line/60 border-t border-line/60">
        {/* Standings */}
        <div className="bg-surface/95 px-6 py-4">
          <div className="text-[12px] font-semibold text-dim mb-2">Standings</div>
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="text-[11px] text-dim">
                <th className="text-left font-semibold pb-2 w-7">#</th>
                <th className="text-left font-semibold pb-2">Team</th>
                <th className="font-semibold pb-2 w-10">W</th>
                <th className="font-semibold pb-2 w-10">L</th>
                <th className="font-semibold pb-2 w-12">PD</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-t border-line/60">
                  <td className={`py-2 font-display text-[18px] ${i === 0 ? 'text-accent' : 'text-dim'}`}>{i + 1}</td>
                  <td className="py-2">
                    <div className="font-semibold text-text truncate">{r.name}</div>
                    <div className="text-[11px] text-dim truncate">{r.playerNames}</div>
                  </td>
                  <td className="py-2 text-center text-success font-semibold">{r.wins}</td>
                  <td className="py-2 text-center text-error font-semibold">{r.losses}</td>
                  <td className={`py-2 text-center font-semibold ${r.pd > 0 ? 'text-success' : r.pd < 0 ? 'text-error' : 'text-dim'}`}>
                    {r.pd > 0 ? `+${r.pd}` : r.pd}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Up next */}
        <div className="bg-surface/95 px-6 py-4">
          <div className="text-[12px] font-semibold text-dim mb-2">Up next</div>
          {next.length === 0 ? (
            <div className="text-[13px] text-dim py-6">All matches played.</div>
          ) : (
            <ol className="list-none m-0 p-0 flex flex-col gap-2">
              {next.map((m, i) => (
                <li
                  key={m.id}
                  className={`flex items-center gap-3 rounded-[12px] px-3.5 py-3 border ${i === 0 ? 'border-accent/40 bg-accent/[0.06]' : 'border-line bg-bg/40'}`}
                >
                  <span className={`text-[11px] font-bold w-14 shrink-0 ${i === 0 ? 'text-accent' : 'text-dim'}`}>
                    {i === 0 ? 'Next' : m.label}
                  </span>
                  <span className="flex-1 min-w-0 text-[13px] font-semibold text-text truncate text-right">{teamName(m.team1)}</span>
                  <span className="text-[11px] font-bold text-dim px-1.5">vs</span>
                  <span className="flex-1 min-w-0 text-[13px] font-semibold text-text truncate">{teamName(m.team2)}</span>
                </li>
              ))}
            </ol>
          )}

          {recent.length > 0 && (
            <>
              <div className="text-[12px] font-semibold text-dim mt-5 mb-2">Just played</div>
              <ul className="list-none m-0 p-0 flex flex-col">
                {recent.map(m => {
                  const w1 = m.winner === m.team1
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-3.5 py-2 border-b border-line/60 last:border-b-0 text-[13px]">
                      <span className={`flex-1 min-w-0 truncate text-right ${w1 ? 'font-semibold text-text' : 'text-dim'}`}>{teamName(m.team1)}</span>
                      <span className="font-display text-[17px] leading-none tabular-nums w-16 text-center">
                        <span className={w1 ? 'text-accent' : 'text-dim'}>{m.score1}</span>
                        <span className="text-dim mx-1">–</span>
                        <span className={!w1 ? 'text-accent' : 'text-dim'}>{m.score2}</span>
                      </span>
                      <span className={`flex-1 min-w-0 truncate ${!w1 ? 'font-semibold text-text' : 'text-dim'}`}>{teamName(m.team2)}</span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

/* ─── Dashboard ──────────────────────────────────────────────────────────── */

export default function LeagueDesktopDashboard({ league, isAdmin, isGuest, currentUserId }) {
  const navigate = useNavigate()
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [showAll, setShowAll] = useState(false)

  const insights = useMemo(() => computeLeagueInsights(league), [league])
  const feed     = useMemo(() => buildActivityFeed(league, 6), [league])

  const ranked = useMemo(() => (
    [...(league.players || [])]
      .map(p => {
        const s = insights.streaks.get(p.id)
        return { ...p, wins: s?.wins ?? 0, losses: s?.losses ?? 0, last5: s?.last5 || [], streak: s?.current || 0 }
      })
      .sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000))
  ), [league, insights])

  const titles = useMemo(
    () => new Map((insights.champions.titles || []).map(t => [t.playerId, t.titles])),
    [insights]
  )

  const tournaments = [...(league.tournaments || [])].reverse()
  const live        = tournaments.filter(isLive)
  const upcoming    = tournaments.filter(t => t.status !== 'completed' && !isLive(t))
  const completed   = tournaments.filter(t => t.status === 'completed')

  const me      = ranked.find(p => p.userId && p.userId === currentUserId)
  const myRank  = me ? ranked.indexOf(me) + 1 : null
  const myCurve = me ? (insights.timelines.byPlayer.get(me.id) || []).map(pt => pt.elo) : []
  const myMove  = me ? computeRankMovement(insights.timelines, me.id) : null

  const goTournament = t => navigate(`/league/${league.id}/tournament/${t.id}`)
  const visibleRows  = showAll ? ranked : ranked.slice(0, 12)

  return (
    <div className="flex flex-col gap-6 pb-10">
      {live.map(t => (
        <LiveTournamentBand key={t.id} league={league} tournament={t} onOpen={() => goTournament(t)} />
      ))}

      <div className="grid grid-cols-12 gap-6 items-start">
        {/* ── Main column: ranking table ── */}
        <div className="col-span-8 flex flex-col gap-6 min-w-0">
          <Panel
            title="Ranking"
            action={<span className="text-[12px] text-dim">{ranked.length} players · by ELO</span>}
          >
            {ranked.length === 0 ? (
              <div className="px-5 pb-6 text-[13px] text-dim">No players yet.</div>
            ) : (
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="text-[11px] text-dim border-y border-line bg-alt/40">
                    <th className="text-left font-semibold py-2.5 pl-5 w-14">#</th>
                    <th className="text-left font-semibold py-2.5">Player</th>
                    <th className="font-semibold py-2.5 w-20">W–L</th>
                    <th className="font-semibold py-2.5 w-20">Win %</th>
                    <th className="font-semibold py-2.5 w-28">Form</th>
                    <th className="text-right font-semibold py-2.5 pr-5 w-20">ELO</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((p, i) => {
                    const isMe = p.userId && p.userId === currentUserId
                    const games = p.wins + p.losses
                    const t = titles.get(p.id)
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSheetPlayer(p)}
                        className={`border-b border-line/70 last:border-b-0 cursor-pointer transition-colors hover:bg-alt/50 ${isMe ? 'bg-accent/[0.07]' : ''}`}
                      >
                        <td className={`py-2.5 pl-5 font-display text-[20px] leading-none ${i < 3 ? 'text-accent' : 'text-dim'}`}>{i + 1}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar player={p} />
                            <span className={`truncate ${isMe ? 'font-bold text-text' : 'font-semibold text-text'}`}>
                              {p.displayName || p.name}
                            </span>
                            {isMe && <span className="text-[10px] font-bold text-accent bg-accent/15 px-1.5 py-0.5 rounded">YOU</span>}
                            {t > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-accent text-[11px] font-bold" title={`${t} title${t === 1 ? '' : 's'}`}>
                                <Trophy size={12} />{t > 1 && `×${t}`}
                              </span>
                            )}
                            {p.streak >= 3 && (
                              <span className="inline-flex items-center gap-0.5 text-accent text-[11px] font-bold" title={`${p.streak} wins in a row`}>
                                <Flame size={12} />{p.streak}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-center text-dim tabular-nums">{p.wins}–{p.losses}</td>
                        <td className="py-2.5 text-center text-text tabular-nums">{games ? `${Math.round((p.wins / games) * 100)}%` : '—'}</td>
                        <td className="py-2.5 text-center"><FormDots last5={p.last5} /></td>
                        <td className="py-2.5 pr-5 text-right font-display text-[20px] leading-none text-text">{p.elo ?? 1000}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            {ranked.length > 12 && (
              <button
                onClick={() => setShowAll(v => !v)}
                className="w-full py-3 border-0 border-t border-line bg-transparent text-accent text-[12px] font-bold hover:bg-alt/40 rounded-b-[16px] transition-colors"
              >
                {showAll ? 'Show top 12' : `Show all ${ranked.length} players`}
              </button>
            )}
          </Panel>

          <div className="min-w-0 [&_.grid-cols-2]:grid-cols-3">
            <LeagueLeaders leaderStats={insights.leaderStats} leaguePlayers={league.players || []} />
            <LeagueRecords
              records={insights.records}
              league={league}
              onSelectPlayer={pid => { const p = ranked.find(x => x.id === pid); if (p) setSheetPlayer(p) }}
            />
          </div>
        </div>

        {/* ── Side column ── */}
        <aside className="col-span-4 flex flex-col gap-6 min-w-0">
          {myRank && (
            <Panel className="overflow-hidden">
              <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-accent/[0.10] to-transparent">
                <div className="text-[12px] font-semibold text-dim mb-1">Your position</div>
                <div className="flex items-end gap-3">
                  <span className="font-display text-[64px] leading-[0.85] text-accent">#{myRank}</span>
                  <div className="pb-1">
                    <div className="font-display text-[22px] leading-none text-text">{me.elo ?? 1000} <span className="text-[14px] text-dim">ELO</span></div>
                    <div className="text-[12px] text-dim mt-0.5">of {ranked.length} players</div>
                  </div>
                  {myCurve.length >= 2 && (
                    <div className="ml-auto w-24 h-14"><EloSparkline points={myCurve} /></div>
                  )}
                </div>
                <div className="flex items-center justify-between mt-3">
                  <FormDots last5={me.last5} />
                  {myMove && myMove.delta !== 0 && (
                    <span className={`flex items-center gap-1 text-[12px] font-semibold ${myMove.delta > 0 ? 'text-success' : 'text-error'}`}>
                      {myMove.delta > 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                      {Math.abs(myMove.delta)} since last tournament
                    </span>
                  )}
                </div>
              </div>
            </Panel>
          )}

          {insights.highlights.length > 0 && (
            <Panel title="Highlights">
              <ul className="list-none m-0 px-2 pb-2">
                {insights.highlights.map(h => {
                  const Icon = HIGHLIGHT_ICONS[h.id] || Trophy
                  return (
                    <li key={h.id}>
                      <button
                        onClick={() => { const p = ranked.find(x => x.id === h.playerId); if (p) setSheetPlayer(p) }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[12px] bg-transparent border-0 text-left hover:bg-alt/60 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-[10px] bg-accent/12 text-accent flex items-center justify-center shrink-0"><Icon size={17} /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[12px] text-dim">{h.label}</span>
                          <span className="block text-[13px] font-semibold text-text truncate">{h.playerName}</span>
                        </span>
                        <span className="font-display text-[24px] leading-none text-text">{h.primary}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )}

          <Panel
            title="Tournaments"
            action={isAdmin && !isGuest && (
              <button
                onClick={() => navigate(`/league/${league.id}/tournament/new`)}
                className="h-8 px-2.5 rounded-[9px] bg-accent/12 text-accent text-[12px] font-bold border-0 flex items-center gap-1 hover:bg-accent/20 transition-colors"
              >
                <Plus size={14} /> New
              </button>
            )}
          >
            {tournaments.length === 0 && <div className="px-5 pb-5 text-[13px] text-dim">No tournaments yet.</div>}
            <ul className="list-none m-0 px-2 pb-2">
              {[...live, ...upcoming, ...completed].map(t => {
                const champ = t.status === 'completed' ? getTournamentPodium(t, league.players || [])?.first : null
                const state = isLive(t) ? 'live' : t.status === 'completed' ? 'done' : 'setup'
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => goTournament(t)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[12px] bg-transparent border-0 text-left hover:bg-alt/60 transition-colors"
                    >
                      <span className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                        state === 'live' ? 'bg-success/15 text-success' : state === 'setup' ? 'bg-accent/12 text-accent' : 'bg-alt text-dim'
                      }`}>
                        {state === 'done' ? <Crown size={16} /> : <Trophy size={16} />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13px] font-semibold text-text truncate">{t.name}</span>
                        <span className="block text-[12px] text-dim truncate">
                          {state === 'live' && 'In progress'}
                          {state === 'setup' && `Upcoming${t.date ? ` · ${formatDate(t.date)}` : ''}`}
                          {state === 'done' && (champ ? `Won by ${champ}` : formatDate(t.date))}
                        </span>
                      </span>
                      {state === 'live'
                        ? <span className="dot-pulse w-2 h-2 rounded-full bg-success shrink-0" />
                        : <ChevronRight size={15} className="text-dim shrink-0" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>

          {feed.length > 0 && (
            <Panel title="Latest results">
              <ul className="list-none m-0 px-5 pb-4 flex flex-col">
                {feed.map(r => (
                  <li key={r.matchId} className="py-2.5 border-b border-line/70 last:border-b-0">
                    <div className="text-[11px] text-dim mb-1 truncate">{r.tournamentName}</div>
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className={`flex-1 min-w-0 truncate ${r.winnerSide === 1 ? 'font-bold text-text' : 'text-dim'}`}>{r.team1.name}</span>
                      <span className="font-display text-[18px] leading-none tabular-nums">
                        <span className={r.winnerSide === 1 ? 'text-accent' : 'text-dim'}>{r.score1}</span>
                        <span className="text-dim mx-1">–</span>
                        <span className={r.winnerSide === 2 ? 'text-accent' : 'text-dim'}>{r.score2}</span>
                      </span>
                      <span className={`flex-1 min-w-0 truncate text-right ${r.winnerSide === 2 ? 'font-bold text-text' : 'text-dim'}`}>{r.team2.name}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>

      <PlayerStatsSheet
        open={!!sheetPlayer}
        onClose={() => setSheetPlayer(null)}
        player={sheetPlayer}
        league={league}
        insights={insights}
        isGuest={isGuest}
      />
    </div>
  )
}
