import { ChevronRight } from 'lucide-react'
import { AppSheet } from '../../ui-new'

const PCT = (n) => `${Math.round((n || 0) * 100)}%`

function formatDate(ms) {
  if (!ms) return ''
  const d = new Date(ms)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** "1st", "2nd", "3rd", "4th"… */
function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

/**
 * Your tournaments, one row each: league and date as a small label, the
 * tournament name, your record and serve as one line, and where you
 * finished as a big number (orange when you won it). Tap for its matches.
 */
export default function TournamentDrillSheet({ open, onClose, tournaments, onSelect }) {
  const list = tournaments || []
  return (
    <AppSheet open={open} onClose={onClose} title="My tournaments">
      {list.length === 0 ? (
        <div className="text-center text-[15px] text-dim py-8">No tournaments to show.</div>
      ) : (
        <div>
          {list.map((t, i) => {
            const note = [
              `${t.wins}W ${t.losses}L`,
              `${t.matches.length} ${t.matches.length === 1 ? 'match' : 'matches'}`,
              t.serves > 0 ? `${PCT(t.serveWinPct)} serve win` : null,
            ].filter(Boolean).join(' · ')
            return (
              <button
                key={t.tournamentId}
                type="button"
                onClick={() => onSelect(t)}
                className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${i < list.length - 1 ? 'border-b border-line' : ''}`}
              >
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
                    {[t.leagueName, formatDate(t.date)].filter(Boolean).join(' · ')}
                  </span>
                  <span className="font-display text-[24px] leading-none text-text truncate">{t.tournamentName}</span>
                  <span className="text-[13px] text-dim truncate">{note}</span>
                </span>
                {t.finishRank && (
                  <span className={`font-display text-[30px] leading-none shrink-0 ${t.finishRank === 1 ? 'text-accent' : 'text-text'}`}>
                    {ordinal(t.finishRank)}
                  </span>
                )}
                <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />
              </button>
            )
          })}
        </div>
      )}
    </AppSheet>
  )
}
