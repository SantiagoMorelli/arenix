import { ChevronRight } from 'lucide-react'
import { calcGroupStandings, roundLabel } from '../../lib/tournament'
import { describeTeam } from '../../lib/teamDisplay'

const ROUND_ORDER = ['r16', 'quarter', 'semi', 'third_place', 'final']
const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th']

/** "Sat 21 Nov" (with the year when it isn't this year). */
function formatDate(val) {
  if (!val) return ''
  let d
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, day] = val.split('-')
    d = new Date(y, m - 1, day)
  } else {
    d = new Date(val)
  }
  if (Number.isNaN(d.getTime())) return ''
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  })
}

const real = ms => (ms || []).filter(m => m.team1 && m.team2)

/** Where the tournament is: the stage's name and how many of its matches are played. */
function stageOf(t) {
  const rounds = (t.knockout?.rounds || []).filter(r => real(r.matches).length)
  if (rounds.length) {
    const sorted = [...rounds].sort((a, b) => ROUND_ORDER.indexOf(a.id) - ROUND_ORDER.indexOf(b.id))
    const cur = sorted.find(r => real(r.matches).some(m => !m.played)) || sorted[sorted.length - 1]
    const ms = real(cur.matches)
    return { label: roundLabel(cur.id), played: ms.filter(m => m.played).length, total: ms.length }
  }
  const groups = t.groups || []
  const ms = groups.length ? groups.flatMap(g => real(g.matches)) : real(t.matches)
  return {
    label: groups.length ? 'Group stage' : 'Round robin',
    played: ms.filter(m => m.played).length,
    total: ms.length,
  }
}

/** The viewer's line: their next match, or their place in the group. */
function myLine(t, players, myPlayerId) {
  if (!myPlayerId) return null
  const teams = t.teams || []
  const mine = teams.find(tm => (tm.players || []).includes(myPlayerId))
  if (!mine) return null
  const all = [
    ...(t.knockout?.rounds || []).flatMap(r => real(r.matches)),
    ...(t.groups || []).flatMap(g => real(g.matches)),
    ...real(t.matches),
  ]
  const next = all.find(m => !m.played && (m.team1 === mine.id || m.team2 === mine.id))
  if (next) {
    const rival = teams.find(tm => tm.id === (next.team1 === mine.id ? next.team2 : next.team1))
    const d = rival ? describeTeam(rival, players) : null
    const name = d ? (d.names?.length ? d.names.join(' & ') : d.title) : 'to be decided'
    return `Your next match: vs ${name}`
  }
  const group = (t.groups || []).find(g => (g.teamIds || []).includes(mine.id))
  if (group && t.phase === 'group') {
    const rows = calcGroupStandings(group, teams, players, t.tieBreakerConfig || {})
    const i = rows.findIndex(r => r.id === mine.id)
    if (i >= 0) return `You: ${PLACE[i] || `${i + 1}th`} in ${group.name}`
  }
  return null
}

/**
 * A tournament being played now, at the top of the league. Same card as the
 * Tournaments list (date · teams, name in Bebas) with a red "Live" mark, the
 * stage it's in with matches played, and the viewer's next match or place.
 */
export default function LiveTournamentCard({ tournament, players = [], myPlayerId = null, onOpen }) {
  const date  = formatDate(tournament.date)
  const teams = (tournament.teams || []).length
  const stage = stageOf(tournament)
  const mine  = myLine(tournament, players, myPlayerId)

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full bg-surface rounded-[18px] border-2 border-error/60 px-4 py-3 flex items-center gap-3 text-left cursor-pointer active:opacity-80"
    >
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] uppercase">
          <span className="flex items-center gap-1.5 text-error font-bold">
            <span className="dot-pulse w-2 h-2 rounded-full bg-error" />
            Live
          </span>
          <span className="text-dim truncate">
            {[date, teams ? `${teams} teams` : null].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="font-display text-[30px] leading-none text-text truncate">{tournament.name}</span>
        <span className="text-[14px] text-dim">
          <span className="font-semibold text-text">{stage.label}</span>
          {stage.total > 0 && ` · ${stage.played} of ${stage.total} played`}
        </span>
        {mine && <span className="text-[14px] font-semibold text-accent truncate">{mine}</span>}
      </span>
      <ChevronRight size={20} className="text-dim shrink-0" />
    </button>
  )
}
