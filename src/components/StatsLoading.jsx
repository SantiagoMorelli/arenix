/**
 * Short loading line for stats that wait for the match point logs, which
 * the league loads only when a screen needs them.
 */
export default function StatsLoading({ className = '' }) {
  return (
    <p role="status" className={`m-0 py-6 text-center text-[14px] text-dim ${className}`}>
      Loading stats…
    </p>
  )
}
