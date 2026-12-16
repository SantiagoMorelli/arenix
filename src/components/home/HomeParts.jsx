import { ChevronRight, Trophy } from 'lucide-react'
import { hueFromString, leagueColor } from './homeUtils'

/** Arenix logo: the volleyball in its halo. */
export function BrandMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="color-mix(in srgb, var(--c-accent) 18%, transparent)" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="var(--c-accent)" strokeWidth="1.8" />
      <path d="M7 16 Q 16 6 25 16" stroke="var(--c-accent)" strokeWidth="1.8" fill="none" />
      <path d="M7 16 Q 16 26 25 16" stroke="var(--c-accent)" strokeWidth="1.8" fill="none" />
      <line x1="16" y1="7" x2="16" y2="25" stroke="var(--c-accent)" strokeWidth="1.8" />
    </svg>
  )
}

/** Logo + ARENIX wordmark, for the top-left of home. */
export function BrandLockup() {
  return (
    <div className="flex items-center gap-2">
      <BrandMark size={28} />
      <span className="font-display text-[24px] leading-none text-text tracking-[2px] pt-0.5">ARENIX</span>
    </div>
  )
}

export function UserAvatar({ name, userId, size = 38 }) {
  const initials = (name || '?')
    .split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('')
  const hue = hueFromString(userId || name || '')
  return (
    <div
      className="flex items-center justify-center font-semibold text-white shrink-0 rounded-full"
      style={{ width: size, height: size, background: `oklch(0.55 0.15 ${hue})`, fontSize: Math.round(size * 0.4) }}
    >
      {initials}
    </div>
  )
}

/** Rounded square with the league's colour and its first letter. */
export function LeagueBadge({ league, size = 40 }) {
  const letter = (league?.name || '?').trim()[0]?.toUpperCase() || '?'
  return (
    <span
      className="flex items-center justify-center text-white font-bold shrink-0 rounded-[12px]"
      style={{ width: size, height: size, background: leagueColor(league), fontSize: Math.round(size * 0.45) }}
    >
      {letter}
    </span>
  )
}

/** Mixto list card: borderless, 18px radius, rows split by hairlines. */
export function ListCard({ children, className = '' }) {
  return (
    <div className={`bg-surface rounded-[18px] overflow-hidden divide-y divide-line ${className}`}>
      {children}
    </div>
  )
}

/**
 * One tappable row: leading visual, title + subtitle, trailing (pill or
 * chevron). `trailing` defaults to a chevron.
 */
export function ListRow({ leading, title, subtitle, trailing, onClick, ariaLabel }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-full flex items-center gap-3 px-4 py-3 min-h-[64px] text-left bg-transparent border-0 cursor-pointer active:bg-alt/60 hover:bg-alt/60 transition-colors"
    >
      {leading}
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] font-semibold text-text leading-snug truncate">{title}</span>
        {subtitle && <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">{subtitle}</span>}
      </span>
      {trailing === undefined ? <ChevronRight size={18} className="text-dim shrink-0" /> : trailing}
    </button>
  )
}

/** Round icon tile used as a row's leading visual. */
export function IconTile({ icon, tone = 'accent' }) {
  const tones = {
    accent:  'bg-accent/15 text-accent',
    free:    'bg-free/15 text-free',
    success: 'bg-success/15 text-success',
    dim:     'bg-alt text-dim',
  }
  return (
    <span className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${tones[tone]}`}>
      {icon}
    </span>
  )
}

export function LivePill() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success shrink-0">
      <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
      Live
    </span>
  )
}

/** Small text button for a section title's right side (e.g. "+ New"). */
export function SectionAction({ icon, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-[15px] font-semibold text-accent bg-transparent border-0 cursor-pointer p-0 active:opacity-70 hover:opacity-80"
    >
      {icon}{children}
    </button>
  )
}

/** "Live now" card for a tournament on the home screen. */
export function LiveNowCard({ tournament, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-[18px] bg-success/10 border-0 flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-80 transition-opacity text-left hover:bg-success/15"
    >
      <span className="w-10 h-10 rounded-full bg-success/15 text-success flex items-center justify-center shrink-0">
        <Trophy size={20} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
          <span className="text-[13px] font-semibold text-success truncate">Live now · {tournament.league?.name}</span>
        </span>
        <span className="block text-[16px] font-semibold text-text leading-tight truncate">{tournament.name}</span>
        {tournament.teams > 0 && <span className="block text-[13px] text-dim">{tournament.teams} teams</span>}
      </span>
      <ChevronRight size={18} className="text-success shrink-0" />
    </button>
  )
}

/**
 * League card for the grids on large screens (home, explore): badge on top,
 * name and a short line under it. `aside` sits at the top right (a pill or a
 * Join control), `meta` is a small last line.
 */
export function LeagueTile({ league, subtitle, aside, meta, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-w-0 min-h-[136px] bg-surface rounded-[18px] p-4 flex flex-col gap-3 text-left border-0 cursor-pointer transition-colors hover:bg-alt/60"
    >
      <span className="w-full flex items-start justify-between gap-2">
        <LeagueBadge league={league} size={44} />
        {aside}
      </span>
      <span className="w-full min-w-0 mt-auto">
        <span className="block text-[16px] font-semibold text-text leading-snug truncate">{league.name}</span>
        {subtitle && <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">{subtitle}</span>}
        {meta && <span className="block text-[13px] text-dim leading-snug truncate mt-1">{meta}</span>}
      </span>
    </button>
  )
}
