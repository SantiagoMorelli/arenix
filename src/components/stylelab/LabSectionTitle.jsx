/** Section heading: the one heading style per direction. */
export default function LabSectionTitle({ dir, children, aside }) {
  const cls = {
    clean: 'text-[20px] font-bold tracking-tight text-(--l-text)',
    mix: 'text-[20px] font-bold tracking-tight text-(--l-text)',
    dense: 'text-[13px] font-bold uppercase tracking-wide text-(--l-dim)',
    beach: 'lab-display text-[26px] font-extrabold uppercase tracking-tight text-(--l-text)',
    tidy: 'text-[13px] font-bold uppercase tracking-wider text-(--l-dim)',
  }[dir]
  return (
    <div className="flex items-end justify-between mt-6 mb-2.5 first:mt-0">
      <div className={cls}>{children}</div>
      {aside && <div className="text-[13px] text-(--l-dim)">{aside}</div>}
    </div>
  )
}
