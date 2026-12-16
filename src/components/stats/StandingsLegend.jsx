/**
 * Plain-language legend for the standings tables' abbreviated column
 * headers (W / L / PF / PA / PD / PTS). Rendered as a footer row inside
 * the table card so beginners can decode the columns without help mode.
 */
const ITEMS = [
  ['W', 'wins'],
  ['L', 'losses'],
  ['PF', 'points scored'],
  ['PA', 'points against'],
  ['PD', 'difference'],
  ['PTS', 'table points'],
]

export default function StandingsLegend() {
  return (
    <div className="px-3.5 py-2.5 border-t border-line text-[13px] text-dim leading-relaxed">
      {ITEMS.map(([abbr, text], i) => (
        <span key={abbr}>
          <span className="font-semibold text-text">{abbr}</span> {text}{i < ITEMS.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </div>
  )
}
