export default function StatusBadge({ tournament }) {
  const { phase, status } = tournament
  if (status === 'completed')
    return <span className="text-[12px] font-semibold text-dim bg-alt px-2.5 py-1 rounded-full shrink-0">Done</span>
  if (['group', 'knockout', 'freeplay'].includes(phase))
    return (
      <span className="text-[12px] font-semibold text-success bg-success/15 px-2.5 py-1 rounded-full shrink-0 inline-flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-success dot-pulse" /> Live
      </span>
    )
  return <span className="text-[12px] font-semibold text-accent bg-accent/15 px-2.5 py-1 rounded-full shrink-0">Setup</span>
}
