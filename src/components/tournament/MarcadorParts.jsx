import TeamName from '../TeamName'
import { teamNumberLabel } from '../../lib/teamDisplay'
import { useTeamNumbers } from '../../contexts/TeamNumbersContext'

/**
 * Scoreboard pieces for the tournament screen (Marcador style): the group
 * table with big numbers and the one-line match. The viewer's own team and
 * matches show in orange.
 */

/**
 * Group table with big numbers. view="short": W and L only. view="full":
 * P, W, L, PF, PA, +/- and Pts. The places that go through (cutAfter)
 * show their number in orange.
 */
export function MarcadorTable({ rows, teams, players, myTeamId, cutAfter = 0, view = 'short', onRowClick }) {
  const full = view === 'full'
  const cols = full
    ? [
        ['P',   r => r.wins + r.losses],
        ['W',   r => r.wins],
        ['L',   r => r.losses],
        ['PF',  r => r.pf ?? 0],
        ['PA',  r => r.pa ?? 0],
        ['+/-', r => { const pd = r.pd ?? (r.pf ?? 0) - (r.pa ?? 0); return pd > 0 ? `+${pd}` : pd }],
        ['Pts', r => r.pts ?? r.wins],
      ]
    : [
        ['W', r => r.wins],
        ['L', r => r.losses],
      ]
  const colW = full ? 'w-7' : 'w-10'
  const numSize = full ? 'text-[18px]' : 'text-[26px]'
  return (
    <div className="bg-surface rounded-[18px] px-1.5 py-1">
      <div className="flex items-center h-[30px] px-2 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
        <span className={full ? 'w-6' : 'w-8'}>#</span>
        <span className="flex-1">Team</span>
        {cols.map(([h]) => <span key={h} className={`${colW} text-center`}>{h}</span>)}
      </div>
      {rows.map((row, i) => {
        const me = row.id === myTeamId
        const team = teams.find(t => t.id === row.id)
        const through = i < cutAfter
        const Row = onRowClick ? 'button' : 'div'
        return (
          <Row
            key={row.id}
            {...(onRowClick ? { type: 'button', onClick: () => onRowClick(row, team) } : {})}
            className={`w-full flex items-center min-h-12 px-2 text-left border-x-0 border-t-0 ${onRowClick ? 'cursor-pointer active:opacity-70' : ''} ${me ? 'bg-alt rounded-[12px]' : 'bg-transparent'} ${
              i < rows.length - 1 ? 'border-b border-line' : 'border-b-0'
            }`}
          >
            <span className={`${full ? 'w-6 text-[20px]' : 'w-8 text-[24px]'} font-display leading-none ${me || through ? 'text-accent' : 'text-dim'}`}>{i + 1}</span>
            <TeamName
              team={team}
              players={players}
              className="flex-1 py-1.5 pr-1"
              titleClassName={`${full ? 'text-[14px]' : 'text-[16px]'} ${me ? 'font-bold text-accent' : 'font-semibold text-text'}`}
              subtitleClassName={`${full ? 'text-[12px]' : 'text-[13px]'} text-dim`}
            />
            {cols.map(([h, get]) => (
              <span
                key={h}
                className={`${colW} text-center font-display ${numSize} leading-none ${
                  me ? 'text-accent' : h === 'L' || h === 'PA' || h === '+/-' ? 'text-dim' : 'text-text'
                }`}
              >
                {get(row)}
              </span>
            ))}
          </Row>
        )
      })}
    </div>
  )
}

/**
 * One match as two scoreboard lines (team and score). Played: the winner is
 * bold with an orange score. A match of the viewer's team gets an orange edge.
 * With team numbers on, "Team 4" shows small under each team's names.
 */
export function MarcadorMatch({ match, info, myTeamId, note, onClick }) {
  const { show: showNumber } = useTeamNumbers()
  const mine = myTeamId && (match.team1 === myTeamId || match.team2 === myTeamId)
  const line = (teamId, score) => {
    const won = match.played && match.winner === teamId
    const isMe = teamId === myTeamId
    const d = info(teamId)
    const number = showNumber && d.names?.length ? teamNumberLabel(d) : null
    return (
      <span className="flex items-center gap-3 min-h-9">
        <span className="flex-1 min-w-0 flex flex-col">
          <span className={`truncate text-[15px] ${
            isMe ? 'font-bold text-accent' : won ? 'font-bold text-text' : match.played ? 'font-medium text-dim' : 'font-semibold text-text'
          }`}>
            {d.title}
          </span>
          {number && <span className="truncate text-[12px] leading-tight text-dim pb-0.5">{number}</span>}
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
      {note && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim pt-1">{note}</span>}
      {line(match.team1, match.score1)}
      {line(match.team2, match.score2)}
    </button>
  )
}
