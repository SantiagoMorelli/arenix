/** Tournament state in words: LIVE (green, pulsing dot), SETUP, DONE. */
export default function StatusBadge({ tournament }) {
  const { phase, status } = tournament
  const cls = 'text-[12px] font-semibold tracking-[0.08em] uppercase shrink-0'
  if (status === 'completed')
    return <span className={`${cls} text-dim`}>Done</span>
  if (['group', 'knockout', 'freeplay'].includes(phase))
    return (
      <span className={`${cls} text-success inline-flex items-center gap-1.5`}>
        <span className="w-1.5 h-1.5 rounded-full bg-success dot-pulse" /> Live
      </span>
    )
  return <span className={`${cls} text-accent`}>Setup</span>
}
