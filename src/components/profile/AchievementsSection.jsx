/**
 * Achievements as one Marcador list. The preview shows the badges closest
 * to unlocking (and the one just unlocked, with a pop); the full list,
 * filtered by category pills, opens in a sheet from "See all" — the same
 * pattern as Recent results. Tap a row for its detail sheet.
 */
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { MarcadorPills, MarcadorEmpty } from '../Marcador'
import { AppSheet } from '../ui-new'
import { CATEGORIES, summarizeByCategory } from '../../lib/achievements'
import { SectionHead, HeadAction } from './ProfileParts'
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

  if (total === 0) return null

  const rows = (list) => (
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
  )

  return (
    <section className="mb-6">
      <SectionHead
        title="Achievements"
        aside={`${totalUnlocked}/${total} unlocked`}
        action={total > preview.length ? <HeadAction onClick={() => { setFilter('all'); setShowAll(true) }}>See all</HeadAction> : null}
      />

      {preview.length === 0 ? (
        <MarcadorEmpty title="All unlocked" text="Every badge is unlocked." />
      ) : rows(preview)}

      <AppSheet open={showAll} onClose={() => setShowAll(false)} title="Achievements">
        <MarcadorPills items={pills} active={filter} onChange={setFilter} className="mb-3" />
        {fullList.length === 0
          ? <div className="text-center text-[15px] text-dim py-6">Nothing in this group.</div>
          : <div className="-mx-4">{rows(fullList)}</div>}
      </AppSheet>

      <AchievementDetailSheet
        achievement={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </section>
  )
}
