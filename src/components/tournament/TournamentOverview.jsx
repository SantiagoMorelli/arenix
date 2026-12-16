import { Loader2, Zap } from 'lucide-react'
import { calcGroupStandings, calcOverallStandings, roundLabel } from '../../lib/tournament'
import { describeTeamById } from '../../lib/teamDisplay'
import { getPodiumTeams } from '../../lib/leagueInsights'
import TeamName from '../TeamName'
import { MarcadorTitle, MarcadorLabel, MarcadorRow } from '../Marcador'

/**
 * TournamentOverview — the main tournament screen in the Marcador style.
 * It shows only what a player looks for: their next match (or the
 * champions once it's over), their group, the knockout and, at the end, how
 * their day went. Every match, the full tables and the stats are one tap
 * away (onOpenView).
 */

const HERO_TEXT = 'text-[#0F1923]' // dark text on the orange card, both modes

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** Every match in the order the Matches view lists them, with its label. */
function orderedMatches(tournament) {
  const groups = tournament.groups || []
  return [
    ...groups.flatMap(g => (g.matches || []).map(m => ({ match: m, label: g.name }))),
    ...(groups.length ? [] : (tournament.matches || []).map((m, i) => ({ match: m, label: `Match ${i + 1}` }))),
    ...(tournament.knockout?.rounds || []).flatMap(r => (r.matches || []).map(m => ({ match: m, label: roundLabel(r.id) }))),
  ]
}

const ready = m => m.team1 && m.team2

/** Orange card: your next match, or the next match on court. */
function NextMatchHero({ entry, mine, note, info, onOpen }) {
  const { match, label } = entry
  const first  = mine ? mine : match.team1
  const second = mine ? (match.team1 === mine ? match.team2 : match.team1) : match.team2
  const a = info(first)
  const b = info(second)
  return (
    <button
      type="button"
      onClick={() => onOpen(match)}
      className={`mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent ${HERO_TEXT} border-0 px-[18px] pt-4 pb-[18px] flex flex-col gap-2.5 text-left cursor-pointer active:opacity-90`}
    >
      <MarcadorLabel className="font-bold">{mine ? 'Your next match' : 'Up next'} · {label}</MarcadorLabel>
      <span className="flex flex-col gap-0.5 min-w-0">
        <span className="font-display text-[34px] leading-none truncate">{a.title}</span>
        <span className="text-[13px] font-bold opacity-70">VS</span>
        <span className="font-display text-[34px] leading-none truncate">{b.title}</span>
      </span>
      {note && <span className="text-[14px] font-semibold">{note}</span>}
    </button>
  )
}

/** Orange card: the champions of a finished tournament. */
function ChampionsHero({ teamId, info, onOpen }) {
  const d = info(teamId)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`mx-4 mb-6 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent ${HERO_TEXT} border-0 px-[18px] pt-4 pb-[18px] flex flex-col gap-1.5 text-left cursor-pointer active:opacity-90`}
    >
      <MarcadorLabel className="font-bold">Champions</MarcadorLabel>
      <span className="font-display text-[40px] leading-none">{d.title}</span>
      {d.subtitle && <span className="text-[14px] font-semibold">{d.subtitle}</span>}
    </button>
  )
}

/** #, team, W–L. The user's team is highlighted; a line marks who goes through. */
function CompactTable({ rows, teams, players, myTeamId, cutAfter }) {
  return (
    <div className="bg-surface rounded-[18px] px-1.5 py-1">
      <div className="flex items-center h-[30px] px-2 text-[11px] font-semibold tracking-[0.08em] uppercase text-dim">
        <span className="w-8">#</span>
        <span className="flex-1">Team</span>
        <span className="w-14 text-right">W–L</span>
      </div>
      {rows.map((row, i) => {
        const me = row.id === myTeamId
        const team = teams.find(t => t.id === row.id)
        const cut = cutAfter && i === cutAfter - 1 && i < rows.length - 1
        return (
          <div
            key={row.id}
            className={`flex items-center min-h-12 px-2 ${me ? 'bg-alt rounded-[12px]' : ''} ${
              cut ? 'border-b-2 border-accent' : i < rows.length - 1 ? 'border-b border-line' : ''
            }`}
          >
            <span className={`w-8 font-display text-[24px] leading-none ${me ? 'text-accent' : 'text-dim'}`}>{i + 1}</span>
            <TeamName
              team={team}
              players={players}
              className="flex-1 py-1.5"
              titleClassName={`text-[16px] ${me ? 'font-bold text-accent' : 'font-semibold text-text'}`}
            />
            <span className={`w-14 text-right font-display text-[24px] leading-none ${me ? 'text-accent' : 'text-text'}`}>
              {row.wins}–{row.losses}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** One knockout match as two scoreboard lines. */
function BracketMatch({ match, info, onClick }) {
  const line = (teamId, score) => {
    const won = match.played && match.winner === teamId
    return (
      <span className="flex items-center gap-3 min-h-9">
        <span className={`flex-1 min-w-0 truncate text-[15px] ${won ? 'font-bold text-text' : match.played ? 'font-medium text-dim' : 'font-semibold text-text'}`}>
          {info(teamId).title}
        </span>
        <span className={`font-display text-[24px] leading-none ${won ? 'text-accent' : 'text-dim'}`}>
          {match.played ? score : ''}
        </span>
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={() => onClick?.(match)}
      disabled={!onClick}
      className="w-full bg-surface rounded-[14px] border-0 px-4 py-1.5 flex flex-col text-left cursor-pointer disabled:cursor-default"
    >
      {line(match.team1, match.score1)}
      {line(match.team2, match.score2)}
    </button>
  )
}

export default function TournamentOverview({
  tournament,
  players = [],
  tbOptions,
  myTeamId = null,
  canScore = false,
  canManage = false,
  onOpenMatch,        // fn(match) — opens it in the matches view
  onStartMatch,       // fn(match) — start / enter a score (scorers)
  onMatchClick,       // fn(match) — a played match's details
  onOpenView,         // fn('matches' | 'standings' | 'stats')
  onOpenResults,      // fn() — final standings and awards
  onAdvance,          // fn() — generate the knockout / final
  advancing = false,
}) {
  const teams     = tournament.teams || []
  const groups    = tournament.groups || []
  const hasGroups = groups.length > 0
  const done      = tournament.status === 'completed'
  const running   = !done && tournament.phase !== 'setup'
  const info      = id => describeTeamById(teams, id, players)
  const tb        = tbOptions || {}

  const all      = orderedMatches(tournament)
  const playable = all.filter(e => ready(e.match))
  const played   = playable.filter(e => e.match.played)
  const pending  = playable.filter(e => !e.match.played)

  // ── Hero: champions, your next match, or the next match on court ──
  let hero = null
  if (done) {
    const champ = getPodiumTeams(tournament)?.firstTeamId
    if (champ) hero = <ChampionsHero teamId={champ} info={info} onOpen={onOpenResults} />
  } else if (running && pending.length) {
    const mineIdx = myTeamId
      ? pending.findIndex(e => e.match.team1 === myTeamId || e.match.team2 === myTeamId)
      : -1
    const idx = mineIdx >= 0 ? mineIdx : 0
    const entry = pending[idx]
    const before = idx > 0 ? pending[idx - 1].match : null
    const note = mineIdx >= 0
      ? (before ? `After ${info(before.team1).title} vs ${info(before.team2).title}` : "You're next on court")
      : canScore
        ? 'Tap to start it or enter the score'
        : `${pending.length} ${pending.length === 1 ? 'match' : 'matches'} left`
    const open = m => (mineIdx < 0 && canScore ? onStartMatch?.(m) : onOpenMatch?.(m))
    hero = (
      <NextMatchHero
        entry={entry}
        mine={mineIdx >= 0 ? myTeamId : null}
        note={note}
        info={info}
        onOpen={open}
      />
    )
  }

  // ── Your day (finished, you played) ──
  let yourDay = null
  if (done && myTeamId) {
    const mine = played.filter(e => e.match.team1 === myTeamId || e.match.team2 === myTeamId)
    if (mine.length) {
      const wins = mine.filter(e => e.match.winner === myTeamId).length
      const myGroup = groups.find(g => (g.teamIds || []).includes(myTeamId))
      const place = myGroup
        ? calcGroupStandings(myGroup, teams, players, tb).findIndex(r => r.id === myTeamId) + 1
        : 0
      yourDay = (
        <section className="px-4 mb-6">
          <MarcadorTitle aside={place ? `${ordinal(place)} in ${myGroup.name}` : null}>Your day</MarcadorTitle>
          <div className="bg-surface rounded-[18px] px-4 py-1">
            {mine.map(({ match: m, label }, i) => {
              const won = m.winner === myTeamId
              const meFirst = m.team1 === myTeamId
              const opp = meFirst ? m.team2 : m.team1
              const score = meFirst ? `${m.score1}–${m.score2}` : `${m.score2}–${m.score1}`
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onMatchClick?.(m)}
                  className={`w-full flex items-center gap-3 min-h-12 bg-transparent border-0 p-0 text-left cursor-pointer ${i < mine.length - 1 ? 'border-b border-line' : ''}`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 ${won ? 'bg-success/15 text-success' : 'bg-error/15 text-error'}`}>
                    {won ? 'W' : 'L'}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[15px] font-semibold text-text">{info(opp).title}</span>
                    <span className="block text-[12px] text-dim">{label}</span>
                  </span>
                  <span className="font-display text-[24px] leading-none text-text">{score}</span>
                </button>
              )
            })}
          </div>
          <div className="text-[13px] text-dim mt-2">{wins} won, {mine.length - wins} lost</div>
        </section>
      )
    }
  }

  // ── Tables while the groups / round robin are on ──
  const knockoutBuilt = (tournament.knockout?.rounds || []).some(r => r.matches?.some(ready))
  const showTables = !done && !knockoutBuilt
  let tables = null
  if (showTables && hasGroups) {
    const myGroup = groups.find(g => (g.teamIds || []).includes(myTeamId))
    const fullGroups = myGroup ? [myGroup] : groups
    const others = myGroup ? groups.filter(g => g.id !== myGroup.id) : []
    tables = (
      <>
        {fullGroups.map(g => (
          <section key={g.id} className="px-4 mb-6">
            <MarcadorTitle aside="Top 2 go through">{g.name}</MarcadorTitle>
            <CompactTable
              rows={calcGroupStandings(g, teams, players, tb)}
              teams={teams}
              players={players}
              myTeamId={myTeamId}
              cutAfter={2}
            />
          </section>
        ))}
        {others.map(g => {
          const leader = calcGroupStandings(g, teams, players, tb)[0]
          const anyPlayed = (g.matches || []).some(m => m.played)
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onOpenView('standings')}
              className="mx-4 mb-3 w-[calc(100%-2rem)] bg-surface rounded-[18px] border-0 px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex flex-col gap-0.5 min-w-0">
                <MarcadorLabel className="text-dim">{g.name}{anyPlayed ? ' · Leading' : ''}</MarcadorLabel>
                <span className="text-[16px] font-bold text-text truncate">
                  {anyPlayed && leader ? `${info(leader.id).title} · ${leader.wins}–${leader.losses}` : `${(g.teamIds || []).length} teams`}
                </span>
              </span>
            </button>
          )
        })}
      </>
    )
  } else if (showTables && (tournament.matches || []).length) {
    tables = (
      <section className="px-4 mb-6">
        <MarcadorTitle aside="Top 2 play the final">Standings</MarcadorTitle>
        <CompactTable
          rows={calcOverallStandings(teams, tournament.matches, players, tb)}
          teams={teams}
          players={players}
          myTeamId={myTeamId}
          cutAfter={2}
        />
      </section>
    )
  }

  // ── Knockout ──
  const rounds = (tournament.knockout?.rounds || []).filter(r => r.matches?.some(ready))
  const knockout = rounds.length > 0 && (
    <section className="px-4 mb-6">
      <MarcadorTitle>Knockout</MarcadorTitle>
      <div className="flex flex-col gap-4">
        {rounds.map(r => {
          const matches = r.matches.filter(ready)
          const notPlayed = done && matches.every(m => !m.played)
          return (
            <div key={r.id}>
              <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">{roundLabel(r.id)}</div>
              {notPlayed ? (
                <div className="text-[14px] text-dim">Not played</div>
              ) : (
                <div className="flex flex-col gap-2">
                  {matches.map(m => (
                    <BracketMatch
                      key={m.id}
                      match={m}
                      info={info}
                      onClick={m.played ? onMatchClick : (canScore && !done ? onStartMatch : null)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )

  // ── Admin: move to the next stage once every match is played ──
  let advance = null
  if (canManage && onAdvance) {
    const groupsDone = hasGroups && tournament.phase === 'group' && groups.every(g => (g.matches || []).every(m => m.played))
    const rrDone = !hasGroups && ['freeplay', 'group', 'setup'].includes(tournament.phase) &&
      (tournament.matches || []).length > 0 && tournament.matches.every(m => m.played)
    if (groupsDone || rrDone) {
      advance = (
        <div className="px-4 mb-6">
          <button
            type="button"
            onClick={onAdvance}
            disabled={advancing}
            className="w-full h-12 rounded-xl bg-accent text-white text-[15px] font-semibold border-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            {advancing ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
            {advancing ? 'Generating…' : groupsDone ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
          </button>
        </div>
      )
    }
  }

  const notStarted = !playable.length && !hasGroups

  return (
    <div className="flex flex-col">
      {hero}
      {yourDay}
      {advance}
      {tables}
      {knockout}
      {notStarted && (
        <div className="px-4 mb-6 text-[15px] text-dim">The matches show up here once the tournament starts.</div>
      )}

      <div className="px-4 flex flex-col border-b border-line">
        <MarcadorRow
          label="All matches"
          aside={!playable.length ? null : done ? `${played.length} played` : `${played.length} of ${playable.length} played`}
          onClick={() => onOpenView('matches')}
        />
        <MarcadorRow label={hasGroups ? 'Group tables' : 'Standings'} onClick={() => onOpenView('standings')} />
        {tournament.phase !== 'setup' && <MarcadorRow label="Stats" onClick={() => onOpenView('stats')} />}
        {done && onOpenResults && <MarcadorRow label="Final standings & awards" onClick={onOpenResults} />}
      </div>
    </div>
  )
}
