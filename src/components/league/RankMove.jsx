import { ArrowUp, ArrowDown } from 'lucide-react'

/**
 * Places a player moved in the ranking since the last tournament:
 * green up arrow, red down arrow, nothing when they stayed put.
 */
export default function RankMove({ move, className = '' }) {
  if (!move || !move.delta) return null
  const up = move.delta > 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[12px] font-bold leading-none flex-shrink-0 ${up ? 'text-success' : 'text-error'} ${className}`}
      title={`${up ? 'Up' : 'Down'} ${Math.abs(move.delta)} since last tournament`}
    >
      {up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
      {Math.abs(move.delta)}
    </span>
  )
}
