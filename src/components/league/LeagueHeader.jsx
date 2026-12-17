import { ChevronLeft } from 'lucide-react'
import { LeagueAvatar } from '../home/HomeParts'

/**
 * League screen header in the Marcador style (same as the tournament screen):
 * back button and actions on a nav row, then a small season line and the
 * league name as a large title. A league with an image shows it beside the
 * title; without one the header stays as it is (no letter circle here).
 */
export default function LeagueHeader({ league, onBack, actions }) {
  return (
    <div className="screen__top px-4 pt-1 pb-3 w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8 lg:pt-4">
      <div className="flex items-center justify-between h-11">
        <button
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text lg:rounded-full lg:hover:bg-alt"
        >
          <ChevronLeft size={26} strokeWidth={2} />
        </button>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      <div className="flex items-center gap-3">
        {league.logoUrl && <LeagueAvatar league={league} size={60} />}
        <div className="flex-1 min-w-0">
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
            Season {new Date().getFullYear()}
            {league.location && <> · {league.location}</>}
          </div>
          <h1 className="m-0 font-display font-normal text-[44px] leading-none text-text break-words lg:text-[52px]">
            {league.name}
          </h1>
        </div>
      </div>
    </div>
  )
}
