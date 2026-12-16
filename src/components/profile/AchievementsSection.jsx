/**
 * Achievements grid with category filter chips, progress rings on locked
 * badges, and a pop animation on the recently-unlocked badge.
 *
 * Default filter: 'all'
 * Tap any badge → AchievementDetailSheet slides up with full info.
 * Audio icon removed.
 */
import { useState } from 'react'
import {
  Award, Crown, Flame, Globe, Hourglass, PlayCircle, Repeat, Rocket,
  Shield, ShieldCheck, Sparkles, Swords, Target, TrendingUp, Trophy,
  Users, Zap,
} from 'lucide-react'
import { InfoPanel } from '../stats/StatInfo'
import SectionTitle from '../tournament/SectionTitle'
import SegmentedTabs from '../tournament/SegmentedTabs'
import { CATEGORIES, summarizeByCategory } from '../../lib/achievements'
import { PROFILE_EXPLANATIONS } from './profileExplanations'
import AchievementDetailSheet from './AchievementDetailSheet'

const ICONS = {
  Award, Crown, Flame, Globe, Hourglass, PlayCircle, Repeat, Rocket,
  Shield, ShieldCheck, Sparkles, Swords, Target, TrendingUp, Trophy,
  Users, Zap,
}

const COLOR_CLASSES = {
  accent:  { ring: 'border-accent/60',  bg: 'bg-accent/15',  text: 'text-accent'  },
  free:    { ring: 'border-free/60',    bg: 'bg-free/15',    text: 'text-free'    },
  success: { ring: 'border-success/60', bg: 'bg-success/15', text: 'text-success' },
  error:   { ring: 'border-error/60',   bg: 'bg-error/15',   text: 'text-error'   },
}

const CONFETTI_VECTORS = [
  { dx: 28,  dy: -34 },
  { dx: -28, dy: -34 },
  { dx: 36,  dy: -8  },
  { dx: -36, dy: -8  },
  { dx: 16,  dy: -42 },
  { dx: -16, dy: -42 },
]

function ProgressRing({ value, color }) {
  const r = 22
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.max(0, Math.min(1, value || 0)))
  const colorClass = COLOR_CLASSES[color]?.text || 'text-accent'
  return (
    <svg
      width="50" height="50" viewBox="0 0 50 50"
      className="absolute inset-0 m-auto pointer-events-none"
    >
      <circle cx="25" cy="25" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" className="text-line" />
      <circle
        cx="25" cy="25" r={r} fill="none" strokeWidth="2"
        stroke="currentColor" strokeLinecap="round"
        className={colorClass}
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 25 25)"
      />
    </svg>
  )
}

function Badge({ achievement, isPopping, onClick }) {
  const Icon = ICONS[achievement.icon] || Award
  const colorClass = COLOR_CLASSES[achievement.color] || COLOR_CLASSES.accent
  const locked = !achievement.unlocked

  return (
    <button
      onClick={onClick}
      className={`
        relative bg-surface rounded-[18px] py-3.5 px-2 text-center w-full
        cursor-pointer transition-all active:scale-95 hover:bg-alt/60
        ${locked ? 'border-0 opacity-50 grayscale' : `border ${colorClass.ring}`}
        ${isPopping ? 'animate-unlock-pop' : ''}
      `}
    >
      <div className="relative w-[50px] h-[50px] mx-auto mb-1.5 flex items-center justify-center">
        {locked && achievement.progressValue > 0 && (
          <ProgressRing value={achievement.progressValue} color={achievement.color} />
        )}
        <div className={`w-9 h-9 rounded-full flex items-center justify-center ${locked ? 'bg-alt' : colorClass.bg}`}>
          <Icon size={18} className={locked ? 'text-dim' : colorClass.text} />
        </div>

        {/* Confetti — rendered only while popping */}
        {isPopping && CONFETTI_VECTORS.map((v, i) => (
          <span
            key={i}
            className="confetti-dot pointer-events-none absolute top-1/2 left-1/2 w-1.5 h-1.5 rounded-full bg-accent"
            style={{
              ['--dx']: `${v.dx}px`,
              ['--dy']: `${v.dy}px`,
              animationDelay: `${i * 30}ms`,
            }}
          />
        ))}
      </div>
      <div className="text-[13px] font-semibold text-text leading-tight px-0.5">{achievement.name}</div>
    </button>
  )
}

export default function AchievementsSection({ achievements, recentlyUnlockedId, helpMode = false }) {
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)

  const summary = summarizeByCategory(achievements || [])
  const filtered = (achievements || []).filter(
    a => filter === 'all' || a.category === filter
  )

  const totalUnlocked = (achievements || []).filter(a => a.unlocked).length
  const total = (achievements || []).length

  const tabs = [
    { id: 'all', label: 'All' },
    ...CATEGORIES
      .filter(c => (summary.find(x => x.id === c.id)?.total || 0) > 0)
      .map(c => ({ id: c.id, label: c.label })),
  ]

  return (
    <section className="mb-6">
      <SectionTitle aside={`${totalUnlocked} of ${total} unlocked`}>Achievements</SectionTitle>

      <InfoPanel open={helpMode}>
        {PROFILE_EXPLANATIONS.achievements}
      </InfoPanel>

      <SegmentedTabs items={tabs} active={filter} onChange={setFilter} size="sub" className="mb-3 lg:max-w-[720px]" />

      <div className="grid grid-cols-3 gap-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 lg:gap-3">
        {filtered.map(a => (
          <Badge
            key={a.id}
            achievement={a}
            isPopping={recentlyUnlockedId === a.id}
            onClick={() => setSelected(a)}
          />
        ))}
      </div>

      <AchievementDetailSheet
        achievement={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </section>
  )
}
