/**
 * AchievementDetailSheet
 *
 * Bottom sheet that opens when the user taps an achievement. Shows, in
 * order: whether it's unlocked and its category (small label), what it is,
 * how far along you are as a big number with a bar, and how to unlock it.
 */
import { AppSheet } from '../ui-new'
import { MarcadorLabel } from '../Marcador'
import { CATEGORIES } from '../../lib/achievements'

export default function AchievementDetailSheet({ achievement, open, onClose }) {
  if (!achievement) return null

  const locked   = !achievement.unlocked
  const pct      = Math.round((achievement.progressValue || 0) * 100)
  const category = CATEGORIES.find(x => x.id === achievement.category)

  // Current stat value for the progress number
  const current = achievement.goal != null
    ? (locked
      ? Math.min(achievement.goal, Math.round((achievement.progressValue || 0) * achievement.goal))
      : achievement.goal)
    : null

  return (
    <AppSheet open={open} onClose={onClose} title={achievement.name}>
      <MarcadorLabel className="text-dim mb-1.5">
        <span className={locked ? 'text-dim' : 'text-success'}>{locked ? 'Locked' : 'Unlocked'}</span>
        {category && ` · ${category.label}`}
      </MarcadorLabel>

      {achievement.description && (
        <p className="m-0 text-[16px] text-text leading-snug mb-5">{achievement.description}</p>
      )}

      {/* Progress */}
      {achievement.goal != null && (
        <div className="mb-5">
          <MarcadorLabel className="text-dim mb-1.5">Progress</MarcadorLabel>
          <div className="flex items-baseline gap-2 mb-2">
            <span className={`font-display text-[44px] leading-none ${locked ? 'text-text' : 'text-success'}`}>
              {current}/{achievement.goal}
            </span>
            <span className="text-[14px] text-dim min-w-0 truncate">{achievement.goalLabel}</span>
          </div>
          <div
            className="h-2 bg-alt rounded-full overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={locked ? pct : 100}
            aria-label="Progress"
          >
            <div
              className={`h-full rounded-full transition-all ${locked ? 'bg-text' : 'bg-success'}`}
              style={{ width: `${locked ? pct : 100}%` }}
            />
          </div>
        </div>
      )}

      {/* How to unlock */}
      {achievement.hint && (
        <div className="border-t border-line pt-4">
          <MarcadorLabel className="text-dim mb-1.5">How to unlock</MarcadorLabel>
          <p className="m-0 text-[15px] leading-relaxed text-text">{achievement.hint}</p>
        </div>
      )}
    </AppSheet>
  )
}
