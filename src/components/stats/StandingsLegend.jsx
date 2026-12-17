/**
 * Plain-language legend for the standings tables' abbreviated column
 * headers, with the same letters the Full table shows (P / W / L / PF / PA /
 * +/- / Pts) and the same words as the tournament's "Columns" sheet.
 * Rendered as a footer row inside the table card, or `bare` as a plain
 * line under the tournament tables while they show every column.
 */
const ITEMS = [
  ['P', 'played'],
  ['W', 'wins'],
  ['L', 'losses'],
  ['PF', 'points scored'],
  ['PA', 'points conceded'],
  ['+/-', 'point difference'],
  ['Pts', 'table points'],
]

export default function StandingsLegend({ bare = false }) {
  return (
    <div className={`${bare ? 'px-1' : 'px-3.5 py-2.5 border-t border-line'} text-[13px] text-dim leading-relaxed`}>
      {ITEMS.map(([abbr, text], i) => (
        <span key={abbr}>
          <span className="font-semibold text-text">{abbr}</span> {text}{i < ITEMS.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </div>
  )
}
