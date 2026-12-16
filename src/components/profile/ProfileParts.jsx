/**
 * Shared pieces of the two profile screens (your own profile and another
 * player's), in the Mixto style: big title, 3 big numbers, borderless
 * 18px-radius cards and one (?) per screen.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { HelpToggle, InfoPanel } from '../stats/StatInfo'
import SectionTitle from '../tournament/SectionTitle'
import { PROFILE_EXPLANATIONS } from './profileExplanations'
import { PCT, formatShortDate } from './profileUtils'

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
 * Back button on the left, the screen's own actions (?, settings) on the right.
 * On tablets and laptops it lines up with the page column (DESK_MID).
 */
export function ProfileNav({ onBack, helpMode, onHelpChange, children }) {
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
      <HelpToggle on={helpMode} onChange={onHelpChange} />
      {children}
    </div>
  )
}

function Avatar({ profile, name, size = 72 }) {
  const avatarUrl = profile?.avatar_url?.startsWith('http') ? profile.avatar_url : null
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

/**
 * Avatar, big name, a short line under it and the 3 big numbers.
 * Laptops: one row, the name on the left and the numbers on the right.
 */
export function ProfileTop({ profile, name, subLine, stats }) {
  const flag = FLAG[(profile?.country || '').toLowerCase()] || ''
  return (
    <div className="pt-1 pb-5 lg:pt-2 lg:pb-6 lg:flex lg:items-center lg:justify-between lg:gap-8">
      <div className="flex items-center gap-4 lg:min-w-0">
        <Avatar profile={profile} name={name} />
        <div className="min-w-0">
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text truncate lg:text-[34px]">
            {name}{flag && <span className="ml-2 text-[24px]">{flag}</span>}
          </h1>
          {subLine && <div className="text-[14px] text-dim mt-0.5 truncate">{subLine}</div>}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-5 lg:mt-0 lg:shrink-0 lg:w-[360px] xl:w-[420px] lg:gap-3">
        {stats.map(s => (
          <div key={s.label} className="bg-surface rounded-[18px] py-3 px-2 text-center">
            <div className={`font-display text-[32px] leading-none ${s.colorClass}`}>{s.value}</div>
            <div className="text-[13px] text-dim mt-1.5">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function EmptyCard({ children }) {
  return (
    <div className="bg-surface rounded-[18px] py-8 px-4 text-center text-[14px] text-dim">
      {children}
    </div>
  )
}

/** Short performance summary (points, aces, serve, side-out, streak, titles). */
export function PerformanceCard({ stats, helpMode }) {
  const l2 = stats.perMatchAverages
  const l3 = stats.serving
  const sample = stats.winRate?.sampleSize ?? stats.totalMatches
  const total = stats.winRate?.totalMatches ?? stats.totalMatches
  const rows = [
    { l: 'Points per match', v: (l2?.sampleSize || 0) > 0 ? (l2?.value?.pointsPerMatch || 0).toFixed(1) : '-' },
    { l: 'Aces per match', v: (l3?.sampleSize || 0) > 0 ? ((l3?.value?.aces || 0) / l3.sampleSize).toFixed(1) : '-' },
    { l: 'Serve win', v: PCT(stats.serving?.value?.serveWinPct) },
    { l: 'Side-out', v: PCT(stats.pressure?.value?.sideOutPct) },
    { l: 'Best win streak', v: stats.bestWinStreak?.value || 0 },
    { l: 'Tournaments won', v: stats.tournamentWins || 0 },
  ]
  return (
    <section className="mb-6">
      <SectionTitle aside={sample < total ? `${sample} of ${total} matches` : null}>Performance</SectionTitle>
      <InfoPanel open={helpMode}>{PROFILE_EXPLANATIONS.performance}</InfoPanel>
      <div className="bg-surface rounded-[18px] divide-y divide-line px-4">
        {rows.map(r => (
          <div key={r.l} className="flex items-center justify-between min-h-[48px]">
            <span className="text-[15px] text-text">{r.l}</span>
            <span className="font-display text-[24px] leading-none text-text">{r.v}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function MatchRow({ m, onPress }) {
  const Tag = onPress ? 'button' : 'div'
  return (
    <Tag
      {...(onPress ? { type: 'button', onClick: () => onPress(m) } : {})}
      className={`w-full flex items-center gap-3 px-4 py-3 min-h-[64px] text-left bg-transparent border-0 ${onPress ? 'cursor-pointer active:bg-alt/60 hover:bg-alt/60 transition-colors' : ''}`}
    >
      <span
        className={`w-9 h-9 rounded-full flex items-center justify-center text-[14px] font-bold shrink-0 ${
          m.won ? 'bg-success/15 text-success' : 'bg-error/15 text-error'
        }`}
        aria-label={m.won ? 'Win' : 'Loss'}
      >
        {m.won ? 'W' : 'L'}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] font-semibold text-text leading-snug truncate">vs {m.opponentName}</span>
        <span className="block text-[14px] text-dim leading-snug truncate mt-0.5">
          {[formatShortDate(m.date), m.tournamentName].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="text-right shrink-0">
        <span className="block font-display text-[24px] leading-none text-text">{m.score1}–{m.score2}</span>
        {m.points != null && <span className="block text-[13px] text-dim mt-1">{m.points} pts</span>}
      </span>
      {onPress && <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />}
    </Tag>
  )
}

/**
 * Match results as one Mixto list card. `wide` (laptops, full-width lists):
 * two columns of separate match cards instead.
 */
export function MatchList({ matches, limit = 30, onPress, wide = false }) {
  if (!matches.length) return <EmptyCard>No matches played yet.</EmptyCard>
  if (wide) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {matches.slice(0, limit).map(m => (
          <div key={m.matchId} className="bg-surface rounded-[18px] overflow-hidden">
            <MatchRow m={m} onPress={onPress} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="bg-surface rounded-[18px] overflow-hidden divide-y divide-line">
      {matches.slice(0, limit).map(m => <MatchRow key={m.matchId} m={m} onPress={onPress} />)}
    </div>
  )
}

/** Overview: last 3 matches, the performance summary, then the achievements. */
export function RecentMatches({ matches, onSeeAll, onPress, helpMode }) {
  return (
    <section className="mb-6">
      <SectionTitle
        aside={matches.length > 3 ? (
          <button type="button" onClick={onSeeAll} className="bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer hover:opacity-80">
            See all
          </button>
        ) : null}
      >
        Recent matches
      </SectionTitle>
      <InfoPanel open={helpMode}>{PROFILE_EXPLANATIONS.matches}</InfoPanel>
      <MatchList matches={matches} limit={3} onPress={onPress} />
    </section>
  )
}
