import { describeTeam } from '../lib/teamDisplay'

/** The team's draw number as a small badge ("7"). */
export function TeamBadge({ number, className = '' }) {
  if (number == null) return null
  return (
    <span
      className={`shrink-0 inline-flex items-center justify-center min-w-[22px] h-[20px] px-1.5 rounded-md bg-alt text-dim text-[12px] font-bold leading-none tabular-nums ${className}`}
      aria-label={`Team ${number}`}
    >
      {number}
    </span>
  )
}

/**
 * TeamName — a team shown the same way everywhere (see lib/teamDisplay):
 * pairs lead with the players' names and a number badge; teams of 3 or 4 show
 * "Team 7" with the players underneath, smaller and cut if they don't fit.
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
  const d = info || describeTeam(team, players)
  const center = align === 'center'
  return (
    <div className={`min-w-0 ${center ? 'text-center' : ''} ${className}`}>
      <div className={`flex items-center gap-1.5 min-w-0 ${center ? 'justify-center' : ''}`}>
        <TeamBadge number={d.badge} />
        <span className={`truncate leading-snug ${titleClassName}`}>{d.title}</span>
        {after}
      </div>
      {showSubtitle && d.subtitle && (
        <div className={`truncate ${subtitleClassName}`}>{d.subtitle}</div>
      )}
    </div>
  )
}
