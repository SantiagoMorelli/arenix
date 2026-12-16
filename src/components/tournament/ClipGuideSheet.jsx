import { useEffect, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { AppSheet } from '../ui-new'
import { fetchTournamentClips } from '../../services/driveService'
import { CLIP_TYPE_GROUPS, FILMING_DAY, FILMING_TIPS, INTERVIEW_GOAL, clipType } from '../../lib/clipTypes'

/** How many uploaded clips of each group, plus interviews and untagged match clips. */
function countClips(clips) {
  const counts = { play: 0, reaction: 0, moment: 0, interview: 0, untagged: 0 }
  for (const c of clips) {
    if (c.kind === 'interview') counts.interview += 1
    else if (clipType(c.clip_type)) counts[clipType(c.clip_type).group] += 1
    else if (c.scope === 'tournament') counts.moment += 1
    else counts.untagged += 1
  }
  return counts
}

function Counter({ have, goal }) {
  const done = have >= goal
  return (
    <span className={`flex-shrink-0 text-[13px] font-bold ${done ? 'text-success' : 'text-dim'}`}>
      {have} / {goal}
    </span>
  )
}

/**
 * "What to film": the day in order, how long each kind of clip should be,
 * and how many of each this tournament already has against a goal.
 */
export default function ClipGuideSheet({ open, onClose, tournamentId }) {
  const [counts, setCounts] = useState(null)

  useEffect(() => {
    if (!open || !tournamentId) return
    let alive = true
    fetchTournamentClips(tournamentId)
      .then(clips => { if (alive) setCounts(countClips(clips)) })
      .catch(() => { if (alive) setCounts(null) })
    return () => { alive = false }
  }, [open, tournamentId])

  const groups = new Map(CLIP_TYPE_GROUPS.map(g => [g.id, g]))

  return (
    <AppSheet open={open} onClose={onClose} title="What to film" icon={<Lightbulb size={18} className="text-accent" />}>
      <div className="flex flex-col gap-4">
        {FILMING_DAY.map((step, i) => (
          <div key={step.title}>
            <div className="text-[15px] font-bold text-text">{i + 1}. {step.title}</div>
            <div className="text-[14px] text-dim mt-0.5">{step.text}</div>
          </div>
        ))}

        <div className="bg-alt rounded-[18px] overflow-hidden">
          {[...groups.values(), { id: 'interview', label: 'Interviews', seconds: '20–60 s', hint: 'Champions first; ask what the day was like.', goal: INTERVIEW_GOAL }].map((g, i, all) => (
            <div key={g.id} className={`px-3 py-2.5 ${i < all.length - 1 ? 'border-b border-line' : ''}`}>
              <div className="flex items-center gap-2">
                <span className="flex-1 text-[15px] font-semibold text-text">
                  {g.label}
                  <span className="text-dim font-normal"> · {g.seconds}</span>
                </span>
                {counts && <Counter have={counts[g.id]} goal={g.goal} />}
              </div>
              <div className="text-[13px] text-dim mt-0.5">{g.hint}</div>
            </div>
          ))}
        </div>
        {counts?.untagged > 0 && (
          <div className="text-[13px] text-dim -mt-2">
            {counts.untagged} match clip{counts.untagged === 1 ? ' has' : 's have'} no type yet. Tap a clip in its match to tag it.
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          {FILMING_TIPS.map(t => (
            <div key={t} className="text-[14px] text-text">• {t}</div>
          ))}
        </div>
      </div>
    </AppSheet>
  )
}
