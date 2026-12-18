import { ChevronRight } from 'lucide-react'
import TeamName from '../TeamName'
import { describeTeam, shortNames, withTeamNumber } from '../../lib/teamDisplay'
import { useTeamNumbers } from '../../contexts/TeamNumbersContext'

/**
 * Scoreboard pieces for the tournament screen (Marcador style): the group
 * table with big numbers and the one-line match. The viewer's own team and
 * matches are shaded (bg-alt), never orange: orange means "goes through" in
 * the tables and the winner's score in the matches.
 */

/**
 * Group table with big numbers. view="short": W and L only. view="full":
 * P, W, L, PF, PA, +/- and Pts. The places that go through (cutAfter)
 * show their number in orange.
 *
 * onRowClick(row, team) makes each row open its team (a › shows at the end).
 * onPlayerClick(playerId) also makes each player's name a link of its own.
 */
export function MarcadorTable({ rows, teams, players, myTeamId, cutAfter = 0, view = 'short', onRowClick, onPlayerClick }) {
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
        {onRowClick && <span className="w-4" aria-hidden="true" />}
      </div>
      {rows.map((row, i) => {
        const me = row.id === myTeamId
        const team = teams.find(t => t.id === row.id)
        const through = i < cutAfter
        const titleClassName = `${full ? 'text-[14px]' : 'text-[16px]'} ${me ? 'font-bold' : 'font-semibold'} text-text`
        const subtitleClassName = `${full ? 'text-[12px]' : 'text-[13px]'} text-dim`
        const rowClassName = `relative w-full flex items-center min-h-12 px-2 text-left border-x-0 border-t-0 ${onRowClick ? 'cursor-pointer active:opacity-70' : ''} ${me ? 'bg-alt rounded-[12px]' : 'bg-transparent'} ${
          i < rows.length - 1 ? 'border-b border-line' : 'border-b-0'
        }`
        const cells = (
          <>
            <span className={`${full ? 'w-6 text-[20px]' : 'w-8 text-[24px]'} font-display leading-none ${through ? 'text-accent' : 'text-dim'}`}>{i + 1}</span>
            {onPlayerClick && team ? (
              <PlayerLinks
                team={team}
                players={players}
                onPlayerClick={onPlayerClick}
                className="flex-1 py-1.5 pr-1"
                titleClassName={titleClassName}
                subtitleClassName={subtitleClassName}
              />
            ) : (
              <TeamName
                team={team}
                players={players}
                className="flex-1 py-1.5 pr-1"
                titleClassName={titleClassName}
                subtitleClassName={subtitleClassName}
              />
            )}
            {cols.map(([h, get]) => (
              <span
                key={h}
                className={`${colW} text-center font-display ${numSize} leading-none ${
                  h === 'L' || h === 'PA' || h === '+/-' ? 'text-dim' : 'text-text'
                }`}
              >
                {get(row)}
              </span>
            ))}
            {onRowClick && <ChevronRight size={16} className="w-4 shrink-0 text-dim" aria-hidden="true" />}
          </>
        )

        // Names are links of their own: the team opens from a button behind
        // the row (a button can't hold other buttons).
        if (onRowClick && onPlayerClick && team) {
          return (
            <div key={row.id} className={rowClassName}>
              <button
                type="button"
                aria-label={`${describeTeam(team, players).text}: team details`}
                onClick={e => { e.stopPropagation(); onRowClick(row, team) }}
                className="absolute inset-0 w-full h-full bg-transparent border-0 p-0 cursor-pointer"
              />
              <div className="relative flex items-center w-full min-w-0 pointer-events-none">{cells}</div>
            </div>
          )
        }

        const Row = onRowClick ? 'button' : 'div'
        return (
          <Row
            key={row.id}
            {...(onRowClick ? { type: 'button', onClick: () => onRowClick(row, team) } : {})}
            className={rowClassName}
          >
            {cells}
          </Row>
        )
      })}
    </div>
  )
}

/**
 * One match as two scoreboard lines (team and score). Played: the winner is
 * bold with an orange score. A match of the viewer's team is shaded and
 * their name is bold (no orange, which is the winner's score).
 * info(teamId) may give a numberLabel ("Team 4"), shown small under the names;
 * a team of 3+ shows its name on top and its players small under it.
 * A best-of-3 match also shows each set's points small before the sets won.
 */
export function MarcadorMatch({ match, info, myTeamId, note, onClick }) {
  const mine = myTeamId && (match.team1 === myTeamId || match.team2 === myTeamId)
  // Best of 3: each set's points in small digits, as in Match details (the
  // set's winner in white, the loser in grey); the big number is sets won.
  const setList = match.played && Array.isArray(match.sets) && match.sets.length > 1 ? match.sets : null
  const line = (teamId, score) => {
    const side = teamId === match.team1 ? 1 : 2
    const won = match.played && match.winner === teamId
    const isMe = teamId === myTeamId
    const d = info(teamId)
    // Second line: the players of a team of 3+ (shown by its name), else
    // "Team 4" for a viewer who turned team numbers on.
    const number = d.labelled ? d.subtitle : d.numberLabel
    return (
      <span className="flex items-center gap-3 min-h-9">
        <span className="flex-1 min-w-0 flex flex-col">
          <span className={`truncate text-[15px] ${
            isMe || won ? 'font-bold text-text' : match.played ? 'font-medium text-dim' : 'font-semibold text-text'
          }`}>
            {d.title}
          </span>
          {number && <span className="truncate text-[12px] leading-tight text-dim pb-0.5">{number}</span>}
        </span>
        {setList && (
          <span className="flex gap-1.5 shrink-0" aria-label={`Sets: ${setList.map(st => side === 1 ? st.s1 : st.s2).join(', ')}`}>
            {setList.map((st, si) => (
              <span key={si} className={`font-display text-[17px] leading-none w-[18px] text-center ${st.winner === side ? 'text-text' : 'text-dim'}`}>
                {side === 1 ? st.s1 : st.s2}
              </span>
            ))}
          </span>
        )}
        <span className={`font-display text-[24px] leading-none ${setList ? 'w-4 text-right' : ''} ${won ? 'text-accent' : 'text-dim'}`}>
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
      className={`w-full ${mine ? 'bg-alt' : 'bg-surface'} rounded-[14px] px-4 py-1.5 flex flex-col text-left cursor-pointer disabled:cursor-default border-2 border-transparent`}
    >
      {note && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim pt-1">{note}</span>}
      {line(match.team1, match.score1)}
      {line(match.team2, match.score2)}
    </button>
  )
}

/**
 * A team's players' names, each one a link to that player (same look as
 * TeamName). Teams of 3+ that don't fit show "Laura, Santi +2"; the "+2"
 * opens the team like the rest of the row.
 */
function PlayerLinks({ team, players = [], onPlayerClick, className = '', titleClassName = '', subtitleClassName = '' }) {
  const { show: showNumber } = useTeamNumbers()
  const d = describeTeam(team, players)
  const ids = team?.players || []
  if (!d.names.length || d.names.length !== ids.length) {
    return <TeamName info={d} className={className} titleClassName={titleClassName} subtitleClassName={subtitleClassName} />
  }
  // The admin's name and, if this viewer turned them on, "Team 4".
  const subtitle = withTeamNumber(d, showNumber).subtitle
  const firstNames = d.large ? shortNames(d.names) : null
  const shown = d.large && firstNames.includes('+') ? 2 : ids.length
  // Teams of 3+: the team's name on top, the player links under it.
  const links = (
    <>
        {ids.slice(0, shown).map((pid, k) => (
          <span key={pid}>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onPlayerClick(pid) }}
              className="pointer-events-auto bg-transparent border-0 p-0 m-0 font-[inherit] text-[length:inherit] text-inherit cursor-pointer underline decoration-line decoration-1 underline-offset-[3px] active:opacity-70"
            >
              {d.large ? d.names[k].trim().split(/\s+/)[0] : d.names[k]}
            </button>
            {k < shown - 1 ? (d.large ? ', ' : ' & ') : ''}
          </span>
        ))}
        {shown < ids.length && <span> +{ids.length - shown}</span>}
    </>
  )
  if (d.labelled) {
    return (
      <div className={`min-w-0 ${className}`}>
        <div className={`truncate leading-snug ${titleClassName}`}>{d.title}</div>
        <div className={`truncate ${subtitleClassName}`}>{links}</div>
      </div>
    )
  }
  return (
    <div className={`min-w-0 ${className}`}>
      <div className={`truncate leading-snug ${titleClassName}`}>{links}</div>
      {subtitle && <div className={`truncate ${subtitleClassName}`}>{subtitle}</div>}
    </div>
  )
}
