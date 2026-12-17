import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { computeLeagueInsights, computeRankMovement } from '../../lib/leagueInsights'
import { MarcadorTitle, MarcadorLabel, MarcadorRow, PlaceChange, MarcadorEmpty } from '../Marcador'
import PlayerStatsSheet from './PlayerStatsSheet'
import LiveTournamentCard from './LiveTournamentCard'

/**
 * LeagueOverview — the league's main screen in the Marcador style. It shows
 * what a player opens the league for, in this order: where they stand and how
 * they moved, the next tournament (soonest thing to act on), the latest
 * tournament (the one being played now, or else who won the last one), the
 * ranking and their rivals. Records, stats and the
 * tournament list are one tap away (onOpenView).
 */

const HERO_TEXT = 'text-on-accent' // dark text on the orange card, both modes
const TOP = 8

const nameOf = p => p?.displayName || p?.name || 'Unknown'

function shortDate(val) {
  if (!val) return ''
  const d = new Date(val)
  if (isNaN(d)) return ''
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Opponents met most often in finished tournaments, with the head-to-head. */
function topRivals(entries, league, limit = 3) {
  const tournaments = new Map((league.tournaments || []).map(t => [t.id, t]))
  const players = league.players || []
  const byOpp = new Map()
  for (const e of entries || []) {
    const t = tournaments.get(e.tournamentId)
    if (t?.status !== 'completed') continue
    const opp = (t.teams || []).find(tm => tm.id === e.opponentTeamId)
    for (const pid of opp?.players || []) {
      const r = byOpp.get(pid) || { playerId: pid, games: 0, wins: 0 }
      r.games++
      if (e.won) r.wins++
      byOpp.set(pid, r)
    }
  }
  return [...byOpp.values()]
    .filter(r => r.games >= 2)
    .sort((a, b) => b.games - a.games || b.wins - a.wins)
    .slice(0, limit)
    .map(r => ({ ...r, player: players.find(p => p.id === r.playerId) }))
    .filter(r => r.player)
}

export default function LeagueOverview({
  league,
  isGuest,
  currentUserId,
  onOpenTournament,   // fn(tournamentId)
  onOpenView,         // fn('stats' | 'tournaments')
  showTournamentsRow = true,
  onNewTournament,    // fn() — admins only; offered when the league has no tournaments
  liveTournaments = [], // tournaments being played now; shown in place of the champions
}) {
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [showAll, setShowAll] = useState(false)

  const insights = useMemo(() => computeLeagueInsights(league), [league])
  const ranked = useMemo(
    () => [...(league.players || [])].sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000)),
    [league],
  )

  const { timelines, champions, matchIndex } = insights
  const lastSnapshot = timelines.snapshots[timelines.snapshots.length - 1]
  const moveOf = pid => computeRankMovement(timelines, pid)

  const me     = !isGuest && currentUserId ? ranked.find(p => p.userId === currentUserId) : null
  const myRank = me ? ranked.indexOf(me) + 1 : null
  const myMove = me ? moveOf(me.id) : null
  const myCurve = me ? timelines.byPlayer.get(me.id) || [] : []
  const myEloDelta = myCurve.length >= 2
    ? Math.round(myCurve[myCurve.length - 1].elo - myCurve[myCurve.length - 2].elo)
    : null
  const rivals = me ? topRivals(matchIndex.get(me.id), league) : []

  // ── Champions ──
  const reigning = champions.reigning
  const titlesOf = new Map((champions.titles || []).map(t => [t.playerId, t.titles]))
  let titlesLine = null
  if (reigning?.playerIds?.length) {
    const counts = reigning.playerIds.map(pid => titlesOf.get(pid) || 0)
    if (counts.every(c => c === 1)) titlesLine = 'First title'
    else if (counts.every(c => c === counts[0])) titlesLine = `${counts[0]} titles each`
  }

  const iAmChampion = !!(me && reigning?.playerIds?.includes(me.id))

  // ── Next tournament (only a real one, set up and not started) ──
  const next = (league.tournaments || []).find(t => t.status !== 'completed' && t.phase === 'setup')
  const noTournaments = (league.tournaments || []).length === 0

  // ── Ranking rows ──
  const visible = showAll ? ranked : ranked.slice(0, TOP)
  const showMeBelow = !showAll && me && myRank > TOP

  const moveText = () => {
    if (!myMove || !lastSnapshot) return null
    const d = myMove.delta
    const places = d === 0 ? 'Same place' : `${d > 0 ? '▲' : '▼'}${Math.abs(d)} ${Math.abs(d) === 1 ? 'place' : 'places'}`
    const elo = myEloDelta ? ` (${myEloDelta > 0 ? '+' : ''}${myEloDelta})` : ''
    return `${places} since ${lastSnapshot.name}${elo}`
  }

  const rankRow = (p, i, extraClass = '') => {
    const isMe = me && p.id === me.id
    return (
      <button
        key={p.id}
        type="button"
        onClick={() => setSheetPlayer(p)}
        className={`w-full flex items-center gap-3 min-h-12 px-2 border-0 text-left cursor-pointer active:opacity-70 ${isMe ? 'bg-alt rounded-[12px]' : 'bg-transparent'} ${extraClass}`}
      >
        <span className={`w-8 font-display text-[24px] leading-none ${isMe ? 'text-accent' : 'text-dim'}`}>{i + 1}</span>
        <span className={`flex-1 min-w-0 truncate text-[16px] ${isMe ? 'font-bold text-accent' : 'font-semibold text-text'}`}>
          {nameOf(p)}
        </span>
        <span className="w-8 text-right"><PlaceChange delta={moveOf(p.id)?.delta ?? null} /></span>
        <span className={`w-14 text-right font-display text-[24px] leading-none ${isMe ? 'text-accent' : 'text-text'}`}>
          {Math.round(p.elo ?? 1000)}
        </span>
      </button>
    )
  }

  return (
    <div className="flex flex-col">
      {/* ── Where you stand ── */}
      {me && (
        <button
          type="button"
          onClick={() => setSheetPlayer(me)}
          className={`mb-6 w-full rounded-[18px] bg-accent ${HERO_TEXT} border-0 px-[18px] pt-4 pb-[18px] flex flex-col gap-1 text-left cursor-pointer active:opacity-90`}
        >
          <MarcadorLabel className="font-bold">You</MarcadorLabel>
          <span className="flex items-baseline gap-3">
            <span className="font-display text-[56px] leading-none">#{myRank}</span>
            <span className="font-display text-[30px] leading-none opacity-80">{Math.round(me.elo ?? 1000)} ELO</span>
          </span>
          {moveText() && <span className="text-[14px] font-semibold">{moveText()}</span>}
        </button>
      )}

      {/* ── Next tournament: the soonest thing to act on ── */}
      {next && (
        <button
          type="button"
          onClick={() => onOpenTournament?.(next.id)}
          className="mb-6 w-full rounded-[18px] bg-surface border-0 px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer active:opacity-90"
        >
          <span className="flex-1 min-w-0 flex flex-col gap-1">
            <MarcadorLabel className="text-dim">
              Next tournament{shortDate(next.date) ? ` · ${shortDate(next.date)}` : ''}
            </MarcadorLabel>
            <span className="font-display text-[26px] leading-none text-text truncate">{next.name}</span>
          </span>
          <ChevronRight size={20} className="text-dim shrink-0" />
        </button>
      )}

      {/* ── No tournaments yet (phone only: laptops show the list beside) ── */}
      {noTournaments && showTournamentsRow && (
        <MarcadorEmpty
          className="mb-6"
          title="No tournaments yet"
          text={onNewTournament ? 'Set one up and the ranking starts moving.' : 'Results show up here after the first one.'}
          action={onNewTournament && (
            <button
              type="button"
              onClick={onNewTournament}
              className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
            >
              New tournament
            </button>
          )}
        />
      )}

      {/* ── Latest tournament: the live one, or else the last champions ── */}
      {liveTournaments.length > 0 && (
        <div className="mb-6 flex flex-col gap-2">
          {liveTournaments.map(t => (
            <LiveTournamentCard
              key={t.id}
              tournament={t}
              players={league.players || []}
              myPlayerId={me?.id ?? null}
              onOpen={() => onOpenTournament?.(t.id)}
            />
          ))}
        </div>
      )}
      {reigning && liveTournaments.length === 0 && (
        <button
          type="button"
          onClick={() => onOpenTournament?.(reigning.tournamentId)}
          className="mb-6 w-full rounded-[18px] bg-surface border-0 px-4 py-3.5 flex flex-col gap-1 text-left cursor-pointer active:opacity-90"
        >
          <MarcadorLabel className="text-dim">Champions · {reigning.tournamentName}</MarcadorLabel>
          <span className={`text-[17px] font-bold leading-snug ${iAmChampion ? 'text-accent' : 'text-text'}`}>{reigning.playerNames}</span>
          {titlesLine && <span className="text-[13px] font-semibold text-dim">{titlesLine}</span>}
        </button>
      )}

      {/* ── Ranking ── */}
      <section className="mb-6">
        <MarcadorTitle aside={lastSnapshot ? `Moves since ${lastSnapshot.name}` : null}>Ranking</MarcadorTitle>
        {ranked.length === 0 ? (
          <MarcadorEmpty title="No players yet" text="The ranking fills in once players are added." />
        ) : (
          <div className="bg-surface rounded-[18px] px-1.5 py-1">
            {visible.map((p, i) => rankRow(p, i, i < visible.length - 1 || showMeBelow ? 'border-b border-line' : ''))}
            {showMeBelow && rankRow(me, myRank - 1)}
          </div>
        )}
        {ranked.length > TOP && (
          <button
            type="button"
            onClick={() => setShowAll(v => !v)}
            className="mt-1 h-11 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
          >
            {showAll ? 'Show top 8' : `All ${ranked.length} players`}
          </button>
        )}
      </section>

      {/* ── Your rivals ── */}
      {rivals.length > 0 && (
        <section className="mb-6">
          <MarcadorTitle aside="Won–lost">Your rivals</MarcadorTitle>
          <div className="bg-surface rounded-[18px] px-4 py-1">
            {rivals.map((r, i) => (
              <button
                key={r.playerId}
                type="button"
                onClick={() => setSheetPlayer(r.player)}
                className={`w-full flex items-center gap-3 min-h-12 bg-transparent border-0 p-0 text-left cursor-pointer active:opacity-70 ${i < rivals.length - 1 ? 'border-b border-line' : ''}`}
              >
                <span className="flex-1 min-w-0 truncate text-[16px] font-semibold text-text">{nameOf(r.player)}</span>
                <span
                  aria-label={`${r.wins} won, ${r.games - r.wins} lost`}
                  className={`font-display text-[24px] leading-none ${r.wins * 2 > r.games ? 'text-success' : r.wins * 2 < r.games ? 'text-error' : 'text-text'}`}
                >
                  {r.wins}–{r.games - r.wins}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col border-b border-line">
        <MarcadorRow label="Records & stats" onClick={() => onOpenView('stats')} />
        {showTournamentsRow && (
          <MarcadorRow
            label="Tournaments"
            aside={(league.tournaments || []).length || null}
            onClick={() => onOpenView('tournaments')}
          />
        )}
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
