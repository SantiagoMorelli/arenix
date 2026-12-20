/**
 * Shared pieces of the two profile screens (your own profile and another
 * player's), in the Marcador style: Bebas name, the rank card with ELO and
 * trend on top, three big numbers, then plain lists. Explanations live in
 * one "How stats work" sheet behind the ⋯ menu, not next to every title.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MarcadorLabel, MarcadorFigure, MarcadorEmpty } from '../Marcador'
import { AppSheet } from '../ui-new'
import EloSparkline from '../league/EloSparkline'
import { PROFILE_EXPLANATIONS, EXPLANATION_ORDER } from './profileExplanations'
import { PCT, formatShortDate, moveLine } from './profileUtils'
import { profilePhotoUrl } from '../../lib/profilePhoto'

const HERO_TEXT = 'text-[#0F1923]' // dark text on the orange card, both modes

const FLAG = {
  argentina: '🇦🇷', 'united states': '🇺🇸', brazil: '🇧🇷', spain: '🇪🇸',
  colombia: '🇨🇴', mexico: '🇲🇽', chile: '🇨🇱', uruguay: '🇺🇾',
  france: '🇫🇷', germany: '🇩🇪', italy: '🇮🇹', australia: '🇦🇺',
  portugal: '🇵🇹', japan: '🇯🇵', canada: '🇨🇦', uk: '🇬🇧',
  'united kingdom': '🇬🇧', netherlands: '🇳🇱', sweden: '🇸🇪', norway: '🇳🇴',
}

function hueFromString(str) {
  if (!str) return 200
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) & 0xffff
  return h % 360
}

/**
 * Back button on the left, the screen's own actions (as words) on the right.
 * On tablets and laptops it lines up with the page column (DESK_MID).
 */
export function ProfileNav({ onBack, children }) {
  return (
    <div className="screen__top flex items-center gap-1 px-2 py-1.5 bg-bg text-text md:mx-auto md:w-full md:max-w-[760px] lg:max-w-[1040px] lg:px-6 lg:pt-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text hover:bg-alt/60"
      >
        <ChevronLeft size={24} />
      </button>
      <div className="flex-1" />
      {children}
    </div>
  )
}

/** Text action for the top bar ("Settings"). */
export function NavTextButton({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-11 px-3 bg-transparent border-0 text-[15px] font-semibold text-accent cursor-pointer active:opacity-70"
    >
      {children}
    </button>
  )
}

function Avatar({ profile, name, size = 64 }) {
  const avatarUrl = profilePhotoUrl(profile?.avatar_url)
  if (avatarUrl) {
    return <img src={avatarUrl} alt="" className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  }
  const initials = (profile?.full_name || name || '?')
    .split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('')
  return (
    <div
      className="rounded-full flex items-center justify-center font-bold text-white shrink-0"
      style={{
        width: size, height: size,
        background: `oklch(0.55 0.15 ${hueFromString(profile?.id || name || '')})`,
        fontSize: Math.round(size * 0.38),
      }}
    >
      {initials}
    </div>
  )
}

/** Avatar, the name as a Bebas page title and one short line under it. */
export function ProfileTop({ profile, name, subLine }) {
  const flag = FLAG[(profile?.country || '').toLowerCase()] || ''
  return (
    <div className="flex items-center gap-4 pt-1 pb-5 lg:pt-2">
      <Avatar profile={profile} name={name} />
      <div className="min-w-0">
        <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text truncate">
          {name}{flag && <span className="ml-2 font-sans text-[22px] align-middle">{flag}</span>}
        </h1>
        {subLine && <div className="text-[14px] text-dim mt-1 truncate">{subLine}</div>}
      </div>
    </div>
  )
}

/**
 * Where the player stands: rank and ELO in big numbers, the league and its
 * size as the label, the move since the last closed tournament and the ELO
 * curve. `mine` paints it orange (the viewer's own card); anyone else's is
 * a plain surface card. `label` is an optional word before the league.
 */
export function RankCard({ standing, mine = false, label, onClick }) {
  if (!standing) return null
  const line = moveLine(standing)
  const Tag = onClick ? 'button' : 'div'
  const tone = mine ? `bg-accent ${HERO_TEXT}` : 'bg-surface text-text'
  const kicker = [label, standing.leagueName, `${standing.of} ${standing.of === 1 ? 'player' : 'players'}`]
    .filter(Boolean).join(' · ')
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`w-full rounded-[18px] border-0 px-[18px] pt-4 pb-[18px] flex items-end gap-3 text-left ${tone} ${onClick ? 'cursor-pointer active:opacity-90' : ''}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <MarcadorLabel className={`truncate ${mine ? 'font-bold' : 'text-dim'}`}>{kicker}</MarcadorLabel>
        <span className="flex items-baseline gap-3 min-w-0">
          <span className={`font-display text-[56px] leading-none shrink-0 ${mine ? '' : 'text-accent'}`}>#{standing.rank}</span>
          <span className="font-display text-[30px] leading-none opacity-80 truncate">{standing.elo} ELO</span>
        </span>
        {line && <span className={`text-[14px] font-semibold ${mine ? '' : 'text-dim'}`}>{line}</span>}
      </span>
      {standing.curve.length >= 2 && (
        <span className="w-24 h-14 shrink-0" aria-hidden="true">
          <EloSparkline points={standing.curve} className={mine ? HERO_TEXT : 'text-accent'} />
        </span>
      )}
    </Tag>
  )
}

/** The three headline numbers in one card. */
export function ProfileFigures({ stats }) {
  if (!stats?.length) return null
  return (
    <div className="bg-surface rounded-[18px] px-4 py-3.5 flex gap-3">
      {stats.map(s => <MarcadorFigure key={s.label} value={s.value} label={s.label} />)}
    </div>
  )
}

/** Section heading: Bebas title, an optional small note and action on the right. */
export function SectionHead({ title, aside, action, className = '' }) {
  return (
    <div className={`mb-2 flex items-center justify-between gap-3 min-h-11 ${className}`}>
      <h2 className="m-0 min-w-0 font-display font-normal text-[28px] leading-none text-text truncate">{title}</h2>
      <span className="flex items-center gap-3 shrink-0">
        {aside && <span className="text-[12px] font-semibold text-dim">{aside}</span>}
        {action}
      </span>
    </div>
  )
}

/** Small accent text button for a section heading ("See all"), 44px tall. */
export function HeadAction({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 -mr-2 px-2 bg-transparent border-0 text-[14px] font-semibold text-accent cursor-pointer active:opacity-70"
    >
      {children}
    </button>
  )
}

/** One stat in a list: label (and a dim note) on the left, Bebas number right. */
export function StatLine({ label, note, value, tone, last }) {
  const color = tone === 'accent' ? 'text-accent' : tone === 'success' ? 'text-success' : tone === 'error' ? 'text-error' : 'text-text'
  return (
    <div className={`flex items-center gap-3 py-3 ${last ? '' : 'border-b border-line'}`}>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-text">{label}</span>
        {note && <span className="block text-[13px] text-dim mt-0.5">{note}</span>}
      </span>
      <span className={`font-display text-[26px] leading-none shrink-0 ${color}`}>{value}</span>
    </div>
  )
}

/**
 * The headline of a stats panel: small label, one big number (or word)
 * with a dim note beside it, and optional content under it (a bar).
 */
export function PanelLead({ label, value, note, children }) {
  return (
    <div className="py-4 border-b border-line">
      <MarcadorLabel className="text-dim">{label}</MarcadorLabel>
      <div className="flex items-baseline gap-2 mt-1.5 min-w-0">
        <span className="font-display text-[48px] leading-none text-text shrink-0">{value}</span>
        {note && <span className="text-[14px] text-dim min-w-0">{note}</span>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

/** Small label that starts a group of rows inside a panel. */
export function PanelGroup({ children, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pt-4 pb-1">
      <MarcadorLabel className="text-dim">{children}</MarcadorLabel>
      {aside && <span className="text-[13px] text-dim shrink-0">{aside}</span>}
    </div>
  )
}

export function EmptyCard({ children, title = 'Nothing yet' }) {
  return <MarcadorEmpty title={title} text={children} />
}

/**
 * Short performance summary: per-match points and aces, the best streak and
 * the best single match. Rows without data are left out; serve and receive
 * numbers live in the Stats tab, titles in the headline numbers.
 */
export function PerformanceCard({ stats }) {
  const l2 = stats.perMatchAverages
  const l3 = stats.serving
  const sample = stats.winRate?.sampleSize ?? stats.totalMatches
  const total = stats.winRate?.totalMatches ?? stats.totalMatches
  const best = stats.bestWinStreak?.value || 0
  const top = (stats.recentMatches || []).reduce(
    (acc, m) => ((m.points || 0) > (acc?.points || 0) ? m : acc),
    null,
  )
  const rows = [
    (l2?.sampleSize || 0) > 0 && { l: 'Points per match', v: (l2?.value?.pointsPerMatch || 0).toFixed(1) },
    (l3?.sampleSize || 0) > 0 && { l: 'Aces per match', v: ((l3?.value?.aces || 0) / l3.sampleSize).toFixed(1) },
    best > 0 && { l: 'Best win streak', v: best },
    top && {
      l: 'Most points in a match',
      note: [`vs ${top.opponentName}`, formatShortDate(top.date)].filter(Boolean).join(' · '),
      v: top.points,
    },
  ].filter(Boolean)
  if (!rows.length) return null
  return (
    <section className="mb-6">
      <SectionHead
        title="Performance"
        aside={sample < total ? `${sample} of ${total} matches` : null}
      />
      <div className="bg-surface rounded-[18px] px-4">
        {rows.map((r, i) => <StatLine key={r.l} label={r.l} note={r.note} value={r.v} last={i === rows.length - 1} />)}
      </div>
    </section>
  )
}

/** The player's score first: 21–15 for a win, 15–21 for a loss. */
function myScore(m) {
  const a = Number(m.score1)
  const b = Number(m.score2)
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return `${m.score1 ?? 0}–${m.score2 ?? 0}`
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  return m.won ? `${hi}–${lo}` : `${lo}–${hi}`
}

/**
 * One match: "WON · Nov 21 · Summer Cup" kicker, the opponent, and the
 * score (yours first) as a big number with your points under it.
 */
function MatchRow({ m, onPress, last }) {
  const Tag = onPress ? 'button' : 'div'
  return (
    <Tag
      {...(onPress ? { type: 'button', onClick: () => onPress(m) } : {})}
      className={`w-full flex items-center gap-3 py-3 text-left bg-transparent border-0 ${onPress ? 'cursor-pointer active:opacity-70' : ''} ${last ? '' : 'border-b border-line'}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
          <span className={m.won ? 'text-success' : 'text-error'}>{m.won ? 'Won' : 'Lost'}</span>
          {[formatShortDate(m.date), m.tournamentName].filter(Boolean).map(s => ` · ${s}`).join('')}
        </span>
        <span className="text-[16px] font-semibold text-text truncate">vs {m.opponentName}</span>
      </span>
      <span className="text-right shrink-0">
        <span className={`block font-display text-[26px] leading-none ${m.won ? 'text-text' : 'text-dim'}`}>{myScore(m)}</span>
        {m.points != null && <span className="block text-[13px] text-dim mt-1">{m.points} pts</span>}
      </span>
      {onPress && <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />}
    </Tag>
  )
}

/**
 * Match results as one list card. `wide` (laptops): the rows flow into two
 * columns inside the same card.
 */
export function MatchList({ matches, limit = 30, onPress, wide = false }) {
  if (!matches.length) {
    return <EmptyCard title="No matches yet">Tournament matches show up here once they are played.</EmptyCard>
  }
  const shown = matches.slice(0, limit)
  const n = shown.length
  const lastFrom = wide ? n - (n % 2 === 0 ? 2 : 1) : n - 1
  return (
    <div className={`bg-surface rounded-[18px] px-4 ${wide ? 'grid grid-cols-2 gap-x-8' : ''}`}>
      {shown.map((m, i) => <MatchRow key={m.matchId} m={m} onPress={onPress} last={i >= lastFrom} />)}
    </div>
  )
}

/** Form guide: W/L letters for the last 5, newest first (words, not just colour). */
function FormLetters({ matches }) {
  const last = matches.slice(0, 5)
  if (last.length < 2) return null
  const wins = last.filter(m => m.won).length
  return (
    <span
      role="img"
      aria-label={`Last ${last.length}: ${wins} won, ${last.length - wins} lost`}
      className="flex items-center gap-1.5"
    >
      {last.map((m, i) => (
        <span
          key={m.matchId || i}
          aria-hidden="true"
          className={`font-display text-[20px] leading-none ${m.won ? 'text-success' : 'text-error'}`}
        >
          {m.won ? 'W' : 'L'}
        </span>
      ))}
    </span>
  )
}

/** Overview: the form guide of the last 5 and the last 3 results. */
export function RecentMatches({ matches, onSeeAll, onPress }) {
  return (
    <section className="mb-6">
      <SectionHead
        title="Recent results"
        aside={<FormLetters matches={matches} />}
        action={matches.length > 3 ? <HeadAction onClick={onSeeAll}>See all</HeadAction> : null}
      />
      <MatchList matches={matches} limit={3} onPress={onPress} />
    </section>
  )
}

/**
 * "How stats work": every explanation of the profile in one sheet, opened
 * from the ⋯ menu. `withLeagues` adds the line about the Leagues tab.
 */
export function StatsGuideSheet({ open, onClose, withLeagues = false }) {
  const items = EXPLANATION_ORDER.filter(([key]) => withLeagues || key !== 'leagues')
  return (
    <AppSheet open={open} onClose={onClose} title="How stats work">
      <div>
        {items.map(([key, title], i) => (
          <div key={key} className={`py-3 ${i < items.length - 1 ? 'border-b border-line' : ''}`}>
            <MarcadorLabel className="text-dim mb-1">{title}</MarcadorLabel>
            <p className="m-0 text-[15px] leading-snug text-text">{PROFILE_EXPLANATIONS[key]}</p>
          </div>
        ))}
      </div>
    </AppSheet>
  )
}
