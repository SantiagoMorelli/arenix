import { ChevronRight } from 'lucide-react'

/**
 * A tournament being played now, shown at the top of the league (Marcador
 * style): a dark strip with a pulsing red dot, "Live now", the tournament's
 * name in Bebas and an arrow. Dark in both light and dark mode.
 */
export default function LiveTournamentCard({ tournament, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-[18px] bg-[#0F1923] dark:bg-alt border-0 flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-90 text-left"
    >
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="flex items-center gap-1.5">
          <span className="dot-pulse w-2 h-2 rounded-full bg-error" />
          <span className="text-[12px] font-bold tracking-[0.08em] uppercase text-error">Live now</span>
        </span>
        <span className="font-display text-[28px] leading-none text-white truncate">{tournament.name}</span>
      </span>
      <ChevronRight size={22} className="text-white/70 shrink-0" />
    </button>
  )
}
