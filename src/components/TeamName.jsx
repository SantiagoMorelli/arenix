import { describeTeam, withTeamNumber } from '../lib/teamDisplay'
import { useTeamNumbers } from '../contexts/TeamNumbersContext'

/**
 * TeamName — a team shown the same way everywhere (see lib/teamDisplay):
 * the players' names, with a name the admin chose underneath. On the
 * tournament screens, a viewer who turned on team numbers also sees the
 * draw number there ("Team 4").
 *
 * Props:
 *   team / players   the team and the league players, or
 *   info             a describeTeam() result already computed
 *   titleClassName   size, weight and colour of the main line
 *   subtitleClassName  same for the line underneath
 *   after            node shown right after the title (e.g. "You")
 *   align            'left' | 'center'
 *   showSubtitle     false hides the second line
 */
export default function TeamName({
  team,
  players = [],
  info,
  titleClassName = 'text-[16px] font-semibold text-text',
  subtitleClassName = 'text-[13px] text-dim',
  after = null,
  align = 'left',
  showSubtitle = true,
  className = '',
}) {
  const { show: showNumber } = useTeamNumbers()
  const d = withTeamNumber(info || describeTeam(team, players), showNumber)
  const center = align === 'center'
  return (
    <div className={`min-w-0 ${center ? 'text-center' : ''} ${className}`}>
      <div className={`flex items-center gap-1.5 min-w-0 ${center ? 'justify-center' : ''}`}>
        <span className={`truncate leading-snug ${titleClassName}`}>{d.title}</span>
        {after}
      </div>
      {showSubtitle && d.subtitle && (
        <div className={`truncate ${subtitleClassName}`}>{d.subtitle}</div>
      )}
    </div>
  )
}
