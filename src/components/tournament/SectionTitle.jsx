/** Section heading in the Marcador style: Bebas title, small note on the right. */
export default function SectionTitle({ children, aside, className = '' }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 mb-2 ${className}`}>
      <h2 className="m-0 font-display font-normal text-[28px] leading-none text-text">{children}</h2>
      {aside && <div className="text-[12px] font-semibold text-dim shrink-0">{aside}</div>}
    </div>
  )
}
