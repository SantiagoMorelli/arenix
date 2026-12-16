/**
 * Achievements as one Marcador list. The preview shows the badges you are
 * closest to unlocking (and the one you just unlocked, with a pop); the
 * full list, filtered by category pills, is one tap away. Tap a row for
 * its detail sheet (progress and how to unlock).
 */
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { MarcadorPills, MarcadorEmpty } from '../Marcador'
import { CATEGORIES, summarizeByCategory } from '../../lib/achievements'
import { PROFILE_EXPLANATIONS } from './profileExplanations'
import { SectionHead } from './ProfileParts'
import AchievementDetailSheet from './AchievementDetailSheet'

const PREVIEW = 3

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map(c => [c.id, c.label]))

/** "12/20" for a locked badge with a goal, "40%" without one. */
function progressText(a) {
  if (a.unlocked) return null
  const p = Math.max(0, Math.min(1, a.progressValue || 0))
  if (a.goal != null) return `${Math.min(a.goal, Math.round(p * a.goal))}/${a.goal}`
  return `${Math.round(p * 100)}%`
}

function AchievementRow({ achievement: a, popping, onClick, last }) {
  const progress = progressText(a)
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${last ? '' : 'border-b border-line'} ${popping ? 'animate-unlock-pop' : ''}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
          {a.unlocked && <span className="text-success">Unlocked · </span>}
          {CATEGORY_LABEL[a.category] || a.category}
        </span>
        <span className={`text-[16px] font-semibold truncate ${a.unlocked ? 'text-text' : 'text-text/80'}`}>{a.name}</span>
        {a.description && <span className="text-[13px] text-dim truncate">{a.description}</span>}
      </span>
      {progress && <span className="font-display text-[24px] leading-none text-dim shrink-0">{progress}</span>}
      <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />
    </button>
  )
}

export default function AchievementsSection({ achievements, recentlyUnlockedId }) {
  const [showAll, setShowAll] = useState(false)
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)

  const all = achievements || []
  const summary = summarizeByCategory(all)
  const totalUnlocked = all.filter(a => a.unlocked).length
  const total = all.length

  // Preview: the badge just unlocked, then the locked ones closest to done.
  const justUnlocked = all.find(a => a.id === recentlyUnlockedId)
  const closest = all
    .filter(a => !a.unlocked && a.id !== recentlyUnlockedId)
    .sort((a, b) => (b.progressValue || 0) - (a.progressValue || 0))
  const preview = [justUnlocked, ...closest].filter(Boolean).slice(0, PREVIEW)

  // Full list: unlocked first, then locked by progress.
  const fullList = all
    .filter(a => filter === 'all' || a.category === filter)
    .sort((a, b) => (b.unlocked - a.unlocked) || ((b.progressValue || 0) - (a.progressValue || 0)))

  const pills = [
    { id: 'all', label: 'All' },
    ...CATEGORIES
      .filter(c => (summary.find(x => x.id === c.id)?.total || 0) > 0)
      .map(c => {
        const s = summary.find(x => x.id === c.id)
        return { id: c.id, label: `${c.label} ${s.unlocked}/${s.total}` }
      }),
  ]

  const list = showAll ? fullList : preview

  return (
    <section className="mb-6">
      <SectionHead
        title="Achievements"
        aside={`${totalUnlocked} of ${total} unlocked`}
        explain={PROFILE_EXPLANATIONS.achievements}
      />

      {showAll && <MarcadorPills items={pills} active={filter} onChange={setFilter} className="mb-3" />}

      {list.length === 0 ? (
        <MarcadorEmpty title="All unlocked" text="Every badge in this list is yours." />
      ) : (
        <div className="bg-surface rounded-[18px] px-4">
          {list.map((a, i) => (
            <AchievementRow
              key={a.id}
              achievement={a}
              popping={recentlyUnlockedId === a.id}
              onClick={() => setSelected(a)}
              last={i === list.length - 1}
            />
          ))}
        </div>
      )}

      {total > PREVIEW && (
        <button
          type="button"
          onClick={() => { setShowAll(v => !v); setFilter('all') }}
          className="mt-2 h-10 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
        >
          {showAll ? 'Show closest to unlock' : `All ${total} achievements`}
        </button>
      )}

      <AchievementDetailSheet
        achievement={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </section>
  )
}
