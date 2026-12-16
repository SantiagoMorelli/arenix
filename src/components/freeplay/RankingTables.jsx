import { MarcadorTable, MarcadorMatch } from '../tournament/MarcadorParts'
import { describeTeam } from '../../lib/teamDisplay'

/**
 * Free play scoreboard pieces in the Marcador style, shared by the session,
 * the public view and the final stats: the team table (big Bebas numbers,
 * teams shown by their players' names), the player table, the results list
 * as two-line scoreboards, and the Active / Done status word.
 */

// Free-play teams keep their roster in `playerIds`; the Marcador pieces read `players`.
const asTeams = teams => (teams || []).map(t => ({ ...t, players: t.playerIds || [] }))

/** "Active" (cyan dot, it marks free play) or "Done", in kicker style. */
export function SessionStatus({ finished, className = '' }) {
  if (finished) {
    return <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase text-dim ${className}`}>Done</span>
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-free ${className}`}>
      <span className="w-2 h-2 rounded-full bg-free animate-pulse" />
      Active
    </span>
  )
}

/**
 * Team table: place, the team (players' names, chosen name under it) and
 * W / L in big numbers; `full` adds P, PF, PA, +/- and Pts. The viewer's
 * team is highlighted; the leader's place is orange once a match is played.
 */
export function TeamsRankingTable({ rows, session, myTeamId, full = false }) {
  if (!rows?.length) {
    return <div className="bg-surface rounded-[18px] px-4 py-5 text-[15px] text-dim text-center">No teams yet</div>
  }
  const anyPlayed = rows.some(r => r.wins + r.losses > 0)
  return (
    <MarcadorTable
      rows={rows}
      teams={asTeams(session?.teams)}
      players={session?.players || []}
      myTeamId={myTeamId}
      cutAfter={anyPlayed ? 1 : 0}
      view={full ? 'full' : 'short'}
    />
  )
}

/** Player table: place, name, W and L in big numbers. Viewer's row highlighted. */
export function PlayersRankingTable({ rows, myPlayerId }) {
  if (!rows?.length) {
    return <div className="bg-surface rounded-[18px] px-4 py-5 text-[15px] text-dim text-center">No players on a team yet</div>
  }
  const anyPlayed = rows.some(r => r.wins + r.losses > 0)
  return (
    <div className="bg-surface rounded-[18px] px-1.5 py-1">
      <div className="flex items-center h-[30px] px-2 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
        <span className="w-8">#</span>
        <span className="flex-1">Player</span>
        <span className="w-10 text-center">W</span>
        <span className="w-10 text-center">L</span>
      </div>
      {rows.map((row, i) => {
        const me = !!myPlayerId && row.id === myPlayerId
        const lead = anyPlayed && i === 0
        return (
          <div
            key={row.id}
            className={`flex items-center min-h-12 px-2 ${me ? 'bg-alt rounded-[12px]' : ''} ${i < rows.length - 1 ? 'border-b border-line' : ''}`}
          >
            <span className={`w-8 font-display text-[24px] leading-none ${me || lead ? 'text-accent' : 'text-dim'}`}>{i + 1}</span>
            <span className={`flex-1 min-w-0 truncate text-[16px] py-1.5 pr-1 ${me ? 'font-bold text-accent' : 'font-semibold text-text'}`}>
              {row.name}
            </span>
            <span className={`w-10 text-center font-display text-[26px] leading-none ${me ? 'text-accent' : 'text-text'}`}>{row.wins}</span>
            <span className={`w-10 text-center font-display text-[26px] leading-none ${me ? 'text-accent' : 'text-dim'}`}>{row.losses}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Played matches as two-line scoreboards, newest first ("Match 4 · Best of 3"
 * on top; best-of matches show sets won). Matches of the viewer's team get
 * the orange edge. Tapping one calls onMatchClick with the match, in the
 * shape the match stats overlay reads.
 */
export function FreePlayMatchList({ session, myTeamId, onMatchClick, className = '' }) {
  const teams = asTeams(session?.teams)
  const players = session?.players || []
  const info = id => describeTeam(teams.find(t => t.id === id), players)
  const played = (session?.games || [])
    .filter(g => g.played)
    .map((g, i) => {
      const useSets = (g.setsPerMatch || 1) > 1
      const label = `Match ${i + 1}`
      return {
        note: useSets ? `${label} · Best of ${g.setsPerMatch}` : label,
        match: {
          id:     g.id,
          team1:  g.team1Id,
          team2:  g.team2Id,
          score1: useSets ? (g.sets || []).filter(s => s.winner === 1).length : (g.score1 ?? 0),
          score2: useSets ? (g.sets || []).filter(s => s.winner === 2).length : (g.score2 ?? 0),
          winner: g.winnerId,
          played: true,
          log:    g.log  || [],
          sets:   g.sets || [],
          label,
        },
      }
    })
    .reverse()

  if (!played.length) {
    return <div className="bg-surface rounded-[18px] px-4 py-5 text-[15px] text-dim text-center">No matches played yet</div>
  }
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {played.map(({ match, note }) => (
        <MarcadorMatch
          key={match.id}
          match={match}
          info={info}
          myTeamId={myTeamId}
          note={note}
          onClick={onMatchClick}
        />
      ))}
    </div>
  )
}
