import { ChevronRight } from 'lucide-react'
import { calcGroupStandings, roundLabel } from '../../lib/tournament'
import { describeTeam } from '../../lib/teamDisplay'

const ROUND_ORDER = ['r16', 'quarter', 'semi', 'third_place', 'final']
const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th']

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

/**
 * The viewer's line: who they still play, or their place in the group.
 * Matches have no fixed order (each referee starts whichever match the teams
 * are free for), so this never says which match comes next.
 */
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
  const left = all.filter(m => !m.played && (m.team1 === mine.id || m.team2 === mine.id))
  if (left.length) {
    const name = m => {
      const rival = teams.find(tm => tm.id === (m.team1 === mine.id ? m.team2 : m.team1))
      return rival ? describeTeam(rival, players).title : 'to be decided'
    }
    if (left.length === 1) return `You still play ${name(left[0])}`
    if (left.length === 2) return `You still play ${name(left[0])} and ${name(left[1])}`
    return `You have ${left.length} matches to play`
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
 * A tournament being played now, at the top of the league: a green "Live"
 * mark with the number of teams, the name in Bebas, the stage it's in with
 * matches played, and who the viewer still plays or their place. No date: it's today.
 */
export default function LiveTournamentCard({ tournament, players = [], myPlayerId = null, onOpen }) {
  const teams = (tournament.teams || []).length
  const stage = stageOf(tournament)
  const mine  = myLine(tournament, players, myPlayerId)

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full bg-surface rounded-[18px] border-2 border-success/60 px-4 py-3 flex items-center gap-3 text-left cursor-pointer active:opacity-80"
    >
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] uppercase">
          <span className="flex items-center gap-1.5 text-success font-bold">
            <span className="dot-pulse w-2 h-2 rounded-full bg-success" />
            Live
          </span>
          {teams > 0 && <span className="text-dim truncate">{teams} teams</span>}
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
