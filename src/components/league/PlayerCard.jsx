import { MarcadorFigure, MarcadorExpandRow } from '../Marcador'
import EloSparkline from './EloSparkline'

const BAR_NAME = {
  spikes: 'Spikes', blocks: 'Blocks', aces: 'Aces', tips: 'Tips',
  serveWinPct: 'Serve win',
}

function Line({ label, value, last }) {
  return (
    <div className={`flex items-center gap-3 py-3 ${last ? '' : 'border-b border-line'}`}>
      <span className="flex-1 min-w-0 text-[15px] font-semibold text-text truncate">{label}</span>
      <span className="font-display text-[26px] leading-none text-text shrink-0">{value}</span>
    </div>
  )
}

/**
 * PlayerCard — a player's league summary in the Marcador style: rank, ELO
 * and record as three big numbers, the trend since the last tournament,
 * then form and honours as plain rows. The shot stats compared with the
 * league's best sit in an expand row (win rate is a row, so its bar is not
 * repeated there). Model comes from computePlayerCard
 * (lib/playerCard.js); `trend`, `curve` and `streak` are optional extras.
 */
export default function PlayerCard({ card, trend = null, curve = [], streak = null }) {
  const games = card.wins + card.losses
  // Win % is already the "Win rate" row; don't draw it again as a bar.
  const bars = card.bars.filter(b => b.key !== 'winPct')
  const rows = [
    games > 0 && { label: 'Win rate', value: `${card.winPct}%` },
    streak?.current >= 2 && { label: 'Current win streak', value: streak.current },
    streak?.best >= 2 && { label: 'Best win streak', value: streak.best },
    card.titles > 0 && { label: card.titles === 1 ? 'Title' : 'Titles', value: card.titles },
    card.style && { label: 'Style', value: card.style },
  ].filter(Boolean)

  return (
    <div>
      <div className="flex gap-3">
        <MarcadorFigure value={card.rank != null ? `#${card.rank}` : '-'} label="Rank" tone={card.rank === 1 ? 'accent' : undefined} />
        <MarcadorFigure value={Math.round(card.elo)} label="ELO" />
        <MarcadorFigure value={`${card.wins}–${card.losses}`} label="Record" />
      </div>

      {(trend || curve.length >= 2) && (
        <div className="flex items-center gap-3 mt-3">
          <span className="flex-1 min-w-0 text-[14px] font-semibold text-text">{trend || 'ELO over the season'}</span>
          {curve.length >= 2 && (
            <span className="w-24 h-10 shrink-0" aria-hidden="true">
              <EloSparkline points={curve} />
            </span>
          )}
        </div>
      )}

      {(rows.length > 0 || bars.length > 0) && (
        <div className="mt-3 border-t border-line">
          {rows.map((r, i) => (
            <Line key={r.label} label={r.label} value={r.value} last={i === rows.length - 1 && bars.length === 0} />
          ))}
          {bars.length > 0 && (
            <MarcadorExpandRow label="Compared with the league" title="Shot stats" last>
              {bars.map(bar => (
                <div key={bar.key} className="flex items-center gap-3 py-1.5">
                  <span className="w-28 shrink-0 text-[14px] text-text">{BAR_NAME[bar.key] || bar.label}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-alt overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.min(100, Math.max(bar.pct, bar.value > 0 ? 6 : 0))}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-display text-[20px] leading-none text-text shrink-0">
                    {bar.value}{bar.suffix || ''}
                  </span>
                </div>
              ))}
              <div className="text-[13px] text-dim mt-1.5">Full bar = the league's best.</div>
            </MarcadorExpandRow>
          )}
        </div>
      )}
    </div>
  )
}
