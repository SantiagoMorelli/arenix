import { ChevronLeft } from 'lucide-react'
import { LeagueAvatar } from './home/HomeParts'

/**
 * The one header of the league screens (League, Tournament, Final standings)
 * in the Marcador style, so moving between them keeps the same frame:
 *
 *   nav row   back on the left, one action on the right (the ⋯ menu, or
 *             "Log in" for guests)
 *   title     the league's image beside a small uppercase
 *             line and the big Bebas title; an optional `aside` (a status
 *             such as ● Live) sits at the title's right end
 *
 * The image is the league's, on every screen inside it, so the league stays
 * recognisable from the tournament and its results. A league without an
 * image shows its letter circle in the same place, so the header looks the
 * same for every league.
 */
export const HEADER_COLUMN = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8 lg:pt-4'

export default function ScreenHeader({ onBack, backLabel = 'Back', league, kicker, title, aside, action, column = HEADER_COLUMN, className = '' }) {
  return (
    <div className={`screen__top px-4 pt-1 pb-3 bg-bg flex-shrink-0 ${column} ${className}`}>
      <div className="flex items-center justify-between h-11">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="w-11 h-11 -ml-2.5 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text rounded-full lg:hover:bg-alt"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
        ) : <span />}
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
      </div>
      <ScreenTitle league={league} kicker={kicker} title={title} aside={aside} />
    </div>
  )
}

/** The title block of the header: league image, small uppercase line, big title. */
export function ScreenTitle({ league, kicker, title, aside }) {
  return (
    <div className="flex items-center gap-3">
      {league && <LeagueAvatar league={league} size={60} />}
      <div className="flex-1 min-w-0">
        {kicker && (
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{kicker}</div>
        )}
        <div className="flex items-center justify-between gap-3">
          <h1 className="m-0 min-w-0 font-display font-normal text-[44px] leading-none text-text break-words lg:text-[52px]">
            {title}
          </h1>
          {aside}
        </div>
      </div>
    </div>
  )
}
