import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { hueFromString, leagueColor, leagueHue } from './homeUtils'
import { ballSeams, seamWidth } from '../../lib/ballMark'
import { profilePhotoUrl } from '../../lib/profilePhoto'

const BALL_R = 14

/**
 * Pieces of the home and explore screens in the Marcador style: lists of
 * leagues and tournaments where each row is a small kicker line and the
 * name in Bebas, "LIVE" in words, no icon tiles.
 */

/** Sandnet logo: the solid ball of the app icon, its seams cut through. */
export function BrandMark({ size = 28 }) {
  const maskId = `ball-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <mask id={maskId}>
        <rect width="32" height="32" fill="#fff" />
        <g stroke="#000" strokeWidth={seamWidth(BALL_R)} strokeLinecap="round" fill="none">
          {ballSeams(16, 16, BALL_R).map((d) => <path key={d} d={d} />)}
        </g>
      </mask>
      <circle cx="16" cy="16" r={BALL_R} fill="var(--c-accent)" mask={`url(#${maskId})`} />
    </svg>
  )
}

/** Logo + SANDNET wordmark, for the top-left of home. */
export function BrandLockup() {
  return (
    <div className="flex items-center gap-2">
      <BrandMark size={28} />
      <span className="font-display text-[26px] leading-none text-text tracking-[2px] pt-0.5">SANDNET</span>
    </div>
  )
}

export function UserAvatar({ name, userId, photoUrl, size = 38 }) {
  // The profile photo when the account has one, otherwise the initials.
  const photo = profilePhotoUrl(photoUrl)
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        className="rounded-full object-cover shrink-0"
        style={{ width: size, height: size }}
      />
    )
  }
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

/** Rounded square with the league's colour and its first letter (used by Profile). */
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

/**
 * The league's picture: its image (logo) cropped to a circle when the admin
 * added one in Settings, otherwise a circle in the league's own colour
 * (always the same for the same league) with its first letter in Bebas. A
 * light tint behind the letter, so it reads in light and dark mode. An image
 * that fails to load falls back to the letter.
 */
export function LeagueAvatar({ league, size = 44 }) {
  const [broken, setBroken] = useState(null)
  const letter = (league?.name || '?').trim()[0]?.toUpperCase() || '?'
  const hue = leagueHue(league)
  const logo = league?.logoUrl && broken !== league.logoUrl ? league.logoUrl : null
  if (logo) {
    return (
      <img
        src={logo}
        alt=""
        aria-hidden="true"
        loading="lazy"
        onError={() => setBroken(logo)}
        className="shrink-0 rounded-full object-cover bg-alt"
        style={{ width: size, height: size, boxShadow: 'inset 0 0 0 1px var(--c-line)' }}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex items-center justify-center shrink-0 rounded-full font-display leading-none"
      style={{
        width: size,
        height: size,
        background: `color-mix(in oklch, ${hue} 20%, var(--c-surface))`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in oklch, ${hue} 45%, transparent)`,
        color: hue,
        fontSize: Math.round(size * 0.56),
        paddingTop: Math.round(size * 0.06),
      }}
    >
      {letter}
    </span>
  )
}

/**
 * The small line under a league's name: "● Tournament live" in green when
 * one is being played, then the dim facts ("Admin · Sydney · 24 players").
 */
export function LeagueLine({ live, info }) {
  if (!live && !info) return null
  return (
    <span className="flex items-center gap-1.5 min-w-0 text-[14px] leading-tight">
      {live && (
        <span className="inline-flex items-center gap-1.5 font-semibold text-success shrink-0">
          <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
          Tournament live
        </span>
      )}
      {live && info && <span className="text-dim shrink-0">·</span>}
      {info && <span className="text-dim truncate">{info}</span>}
    </span>
  )
}

/**
 * One league in a ListCard: its avatar, the name in Bebas and the small
 * live line under it. `trailing` replaces the chevron (null for none).
 */
export function LeagueRow({ league, live, info, onClick, trailing }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 py-3 text-left bg-transparent border-0 cursor-pointer active:opacity-70"
    >
      <LeagueAvatar league={league} />
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="font-display text-[28px] leading-none text-text truncate pt-0.5">{league.name}</span>
        <LeagueLine live={live} info={info} />
      </span>
      {trailing === undefined ? <ChevronRight size={20} className="text-dim shrink-0" /> : trailing}
    </button>
  )
}

/** Marcador list card: surface, 18px radius, rows split by inset hairlines. */
export function ListCard({ children, className = '' }) {
  return (
    <div className={`bg-surface rounded-[18px] px-4 divide-y divide-line ${className}`}>
      {children}
    </div>
  )
}

/** "● LIVE" in words, green, kicker size. */
export function LiveMark({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-bold tracking-[0.08em] uppercase text-success shrink-0 ${className}`}>
      <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
      Live
    </span>
  )
}

/** Kept for older imports: same as LiveMark. */
export function LivePill() {
  return <LiveMark />
}

/** Small uppercase line above a name. tone: dim | success | free | accent. */
export function Kicker({ children, tone = 'dim', className = '' }) {
  const color = { dim: 'text-dim', success: 'text-success', free: 'text-free', accent: 'text-accent', error: 'text-error' }[tone] || 'text-dim'
  return (
    <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase truncate ${color} ${className}`}>{children}</span>
  )
}

/**
 * One tappable row of a ListCard: a kicker line on top (with an optional
 * LIVE mark in front), the name in Bebas and an optional dim note. `trailing`
 * replaces the chevron (pass null for none). small: 24px name instead of 26px.
 */
export function NameRow({ kicker, kickerTone, live, name, note, trailing, onClick, ariaLabel, small = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-full flex items-center gap-3 py-3 text-left bg-transparent border-0 cursor-pointer active:opacity-70"
    >
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        {(kicker || live) && (
          <span className="flex items-center gap-2 min-w-0">
            {live && <LiveMark />}
            {kicker && <Kicker tone={kickerTone}>{kicker}</Kicker>}
          </span>
        )}
        <span className={`font-display leading-none text-text truncate ${small ? 'text-[24px]' : 'text-[26px]'}`}>
          {name}
        </span>
        {note && <span className="text-[14px] text-dim truncate">{note}</span>}
      </span>
      {trailing === undefined ? <ChevronRight size={20} className="text-dim shrink-0" /> : trailing}
    </button>
  )
}

/** Small text button for a section title's right side ("New"). `icon` is ignored. */
// eslint-disable-next-line no-unused-vars
export function SectionAction({ icon, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[15px] font-semibold text-accent bg-transparent border-0 cursor-pointer p-0 active:opacity-70 hover:opacity-80"
    >
      {children}
    </button>
  )
}

/** A live tournament as a list row: LIVE · league and the name in Bebas. */
export function LiveRow({ tournament, onOpen }) {
  return (
    <NameRow
      live
      kicker={tournament.league?.name}
      name={tournament.name}
      onClick={onOpen}
    />
  )
}

/**
 * League card for the grids on large screens (home, explore): the league's
 * avatar on top, the name in Bebas at the bottom and the small live line
 * under it. `aside` (a Join control) sits at the top right, outside the
 * card's own button so the two never nest.
 */
export function LeagueTile({ league, info, aside, live, onClick }) {
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={onClick}
        className="w-full min-w-0 min-h-[136px] bg-surface rounded-[18px] p-4 flex flex-col gap-3 text-left border-0 cursor-pointer transition-colors hover:bg-alt/60"
      >
        <LeagueAvatar league={league} size={44} />
        <span className="w-full min-w-0 mt-auto flex flex-col gap-1">
          <span className="font-display text-[30px] leading-none text-text truncate">{league.name}</span>
          <LeagueLine live={live} info={info} />
        </span>
      </button>
      {aside && <span className="absolute top-2 right-2 flex items-center">{aside}</span>}
    </div>
  )
}
