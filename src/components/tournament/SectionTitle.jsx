/** The one section heading style on the tournament screen. */
export default function SectionTitle({ children, aside, className = '' }) {
  return (
    <div className={`flex items-end justify-between gap-3 mb-2.5 ${className}`}>
      <h2 className="m-0 text-[20px] font-bold tracking-tight text-text leading-tight">{children}</h2>
      {aside && <div className="text-[13px] text-dim shrink-0">{aside}</div>}
    </div>
  )
}
