import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { roundLabel } from '../../lib/tournament'
import { MarcadorTitle, MarcadorEmpty, MarcadorMenuCard, MarcadorMenuItem } from '../Marcador'
import MatchCard, { MatchList } from './MatchCard'

/**
 * Matches tab (phone, and the matches column on laptops), adapted to the
 * tournament's state:
 *
 *   Running   one part at a time (a group or the knockout). The part's title
 *             is itself the picker: "GROUP A ⌄" opens a small list of the
 *             other parts, so there is no row of buttons. It opens on the
 *             knockout once that has started, otherwise on the viewer's group
 *             (or the first). Each list shows the matches to play, then the
 *             played ones; matches have no fixed order (each referee starts
 *             whichever the teams are free for).
 *   Finished  no picker: every match in one list, the last stages first
 *             (Final, 3rd place, semi-finals, quarter-finals…, then the group
 *             stage), and inside each stage the latest match first.
 *
 * A played match opens its details; an unplayed one opens the start sheet
 * for scorers. initialPart: 'g_<groupId>' | '<groupId>' | 'knockout' — the
 * part to open on (e.g. back from scoring a match).
 */

// Later stages first once the tournament is over.
const LATEST_FIRST = ['final', 'third_place', 'semi', 'quarter', 'r16']

const real = ms => (ms || []).filter(m => m.team1 && m.team2)

/** When a match was played, for "latest first": its start, else creation. */
const whenOf = m => String(m.startedAt || m.createdAt || '')
const latestFirst = (items, matchOf = x => x) => items
  .map((item, i) => ({ item, i }))
  .sort((a, b) => whenOf(matchOf(b.item)).localeCompare(whenOf(matchOf(a.item))) || b.i - a.i)
  .map(x => x.item)

function normalizePart(id) {
  if (!id) return null
  if (id === 'knockout') return 'ko'
  if (id.startsWith('g_')) return id.slice(2)
  return id
}

export default function MarcadorMatches({
  tournament,
  players = [],
  myTeamId = null,
  canScore = false,
  onStartMatch,
  onMatchClick,
  initialPart,
}) {
  const [picked, setPicked] = useState(() => normalizePart(initialPart))
  const [open, setOpen] = useState(false)

  const teams  = tournament.teams || []
  const groups = tournament.groups || []
  const done   = tournament.status === 'completed'
  const rounds = (tournament.knockout?.rounds || []).filter(r => (r.matches || []).length)
  const rr     = real(tournament.matches)

  const card = {
    teams,
    players,
    myTeamId,
    closed: done,
    onClick: onMatchClick,
    onStart: canScore && !done ? onStartMatch : undefined,
  }
  const list = matches => <MatchList matches={matches} {...card} />

  const playedOf = ms => {
    const n = ms.filter(m => m.played).length
    return n === ms.length ? 'All played' : `${n} of ${ms.length} played`
  }

  const groupParts = groups.filter(g => real(g.matches).length)
  if (!groupParts.length && !rounds.length && !rr.length) {
    return (
      <div className="px-4 mb-6">
        <MarcadorEmpty title="No matches yet" text="They show up here once the tournament starts." />
      </div>
    )
  }

  // ── Finished: one list, latest stage first ──────────────────────────────
  if (done) {
    const rank = id => { const i = LATEST_FIRST.indexOf(id); return i < 0 ? 99 : i }
    const koSections = [...rounds]
      .sort((a, b) => rank(a.id) - rank(b.id))
      .map(r => {
        const played = real(r.matches).filter(m => m.played)
        if (!played.length) return null // a round left unplayed (e.g. 3rd place)
        return (
          <section key={r.id} className="px-4 mb-6">
            <MarcadorTitle>{roundLabel(r.id)}</MarcadorTitle>
            <div className="flex flex-col gap-2">
              {latestFirst(played).map(m => <MatchCard key={m.id} match={m} {...card} />)}
            </div>
          </section>
        )
      })
      .filter(Boolean)

    const stage = groups.length
      ? groups.flatMap(g => real(g.matches).filter(m => m.played).map(match => ({ match, label: g.name })))
      : rr.filter(m => m.played).map(match => ({ match, label: null }))

    return (
      <div className="flex flex-col">
        {koSections}
        {stage.length > 0 && (
          <section className="px-4 mb-6">
            <MarcadorTitle aside={`${stage.length} ${stage.length === 1 ? 'match' : 'matches'}`}>
              {groups.length ? 'Group stage' : 'Matches'}
            </MarcadorTitle>
            <div className="flex flex-col gap-2">
              {latestFirst(stage, x => x.match).map(({ match, label }) => (
                <MatchCard key={match.id} match={match} label={label} {...card} />
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  // ── Running: one part at a time, the title is the picker ────────────────
  const mineGroup = groups.find(g => (g.teamIds || []).includes(myTeamId))?.id
  const parts = [
    ...groupParts.map(g => ({ id: g.id, label: g.name, matches: real(g.matches), mine: g.id === mineGroup })),
    ...(rounds.length ? [{ id: 'ko', label: 'Knockout', matches: rounds.flatMap(r => real(r.matches)) }] : []),
  ]
  const fallback = rounds.length ? 'ko' : (parts.some(p => p.id === mineGroup) ? mineGroup : parts[0]?.id)
  const partId = parts.some(p => p.id === picked) ? picked : fallback
  const part = parts.find(p => p.id === partId)
  const many = parts.length > 1

  return (
    <div className="flex flex-col">
      {many && part && (
        <div className="relative px-4 mb-3">
          <button
            type="button"
            onClick={() => setOpen(v => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`${part.label}, change part`}
            className="w-full flex items-center justify-between gap-3 bg-transparent border-0 p-0 text-left cursor-pointer active:opacity-70"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-[28px] leading-none text-text truncate pt-0.5">{part.label}</span>
              <ChevronDown size={20} strokeWidth={2.5} className={`text-accent shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </span>
            <span className="text-[12px] font-semibold text-dim shrink-0">{playedOf(part.matches)}</span>
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
              <MarcadorMenuCard className="absolute left-4 top-10 z-50">
                {parts.map(p => (
                  <MarcadorMenuItem key={p.id} onClick={() => { setPicked(p.id); setOpen(false) }}>
                    <span className={p.id === partId ? 'text-accent' : ''}>{p.label}</span>
                    <span className="text-dim font-medium">{p.mine ? ' · Your group' : ''} · {playedOf(p.matches)}</span>
                  </MarcadorMenuItem>
                ))}
              </MarcadorMenuCard>
            </>
          )}
        </div>
      )}

      {partId === 'ko' && rounds.map(r => (
        <section key={r.id} className="px-4 mb-6">
          {many
            ? <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-2">{roundLabel(r.id)}</div>
            : <MarcadorTitle>{roundLabel(r.id)}</MarcadorTitle>}
          {list(r.matches)}
        </section>
      ))}

      {groupParts.filter(g => g.id === partId).map(g => (
        <section key={g.id} className="px-4 mb-6">
          {!many && <MarcadorTitle aside={playedOf(real(g.matches))}>{g.name}</MarcadorTitle>}
          {list(real(g.matches))}
        </section>
      ))}

      {!groups.length && rr.length > 0 && (
        <section className="px-4 mb-6">
          <MarcadorTitle aside={playedOf(rr)}>Matches</MarcadorTitle>
          {list(rr)}
        </section>
      )}
    </div>
  )
}
