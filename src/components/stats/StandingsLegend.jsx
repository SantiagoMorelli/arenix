/**
 * Plain-language legend for the standings tables' abbreviated column
 * headers, with the same letters the Full table shows (P / W / L / PF / PA /
 * +/- / Pts) and the same words as the tournament's "Columns" sheet.
 * Rendered as a footer row inside the table card, or `bare` as a plain
 * line under the tournament tables while they show every column.
 * `order` (from lib/rankingOrder) adds a second line with what decides the
 * places, numbered in the order it applies.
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

export default function StandingsLegend({ bare = false, order = null }) {
  return (
    <div className={`${bare ? 'px-1' : 'px-3.5 py-2.5 border-t border-line'} text-[13px] text-dim leading-relaxed`}>
      <div>
        {ITEMS.map(([abbr, text], i) => (
          <span key={abbr}>
            <span className="font-semibold text-text">{abbr}</span> {text}{i < ITEMS.length - 1 ? ' · ' : ''}
          </span>
        ))}
      </div>
      {order?.length > 0 && (
        <div className="mt-1">
          <span className="font-semibold text-text">Order</span>{' '}
          {order.map((step, i) => (
            <span key={step}>
              <span className="font-semibold text-text tabular-nums">{i + 1}</span> {step}{i < order.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
