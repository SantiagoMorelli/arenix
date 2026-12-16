import TeamName from '../TeamName'

/**
 * Scoreboard pieces for the tournament screen (Marcador style): the group
 * table with big numbers and the one-line match. The viewer's own team and
 * matches show in orange.
 */

/** #, team, W–L and point difference. A line marks who goes through. */
export function MarcadorTable({ rows, teams, players, myTeamId, cutAfter = 0 }) {
  return (
    <div className="bg-surface rounded-[18px] px-1.5 py-1">
      <div className="flex items-center h-[30px] px-2 text-[11px] font-semibold tracking-[0.08em] uppercase text-dim">
        <span className="w-8">#</span>
        <span className="flex-1">Team</span>
        <span className="w-14 text-right">W–L</span>
        <span className="w-11 text-right">+/–</span>
      </div>
      {rows.map((row, i) => {
        const me = row.id === myTeamId
        const team = teams.find(t => t.id === row.id)
        const cut = cutAfter > 0 && i === cutAfter - 1 && i < rows.length - 1
        const pd = row.pd ?? (row.pf ?? 0) - (row.pa ?? 0)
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
            <span className={`w-11 text-right font-display text-[20px] leading-none ${me ? 'text-accent' : 'text-dim'}`}>
              {pd > 0 ? `+${pd}` : pd}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * One match as two scoreboard lines (team and score). Played: the winner is
 * bold with an orange score. A match of the viewer's team gets an orange edge.
 */
export function MarcadorMatch({ match, info, myTeamId, note, onClick }) {
  const mine = myTeamId && (match.team1 === myTeamId || match.team2 === myTeamId)
  const line = (teamId, score) => {
    const won = match.played && match.winner === teamId
    const isMe = teamId === myTeamId
    return (
      <span className="flex items-center gap-3 min-h-9">
        <span className={`flex-1 min-w-0 truncate text-[15px] ${
          isMe ? 'font-bold text-accent' : won ? 'font-bold text-text' : match.played ? 'font-medium text-dim' : 'font-semibold text-text'
        }`}>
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
      onClick={onClick ? () => onClick(match) : undefined}
      disabled={!onClick}
      className={`w-full bg-surface rounded-[14px] px-4 py-1.5 flex flex-col text-left cursor-pointer disabled:cursor-default border-2 ${mine ? 'border-accent' : 'border-transparent'}`}
    >
      {note && <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-dim pt-1">{note}</span>}
      {line(match.team1, match.score1)}
      {line(match.team2, match.score2)}
    </button>
  )
}
