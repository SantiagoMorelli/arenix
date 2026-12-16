import { useNavigate } from 'react-router-dom'
import { CalendarDays, Users } from 'lucide-react'

function parseDay(val) {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const d = val ? new Date(val) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

function daysUntil(day) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((day - today) / 86400000)
}

function playerCount(t) {
  return new Set((t.teams || []).flatMap(tm => tm.players || [])).size
}

/**
 * "Next tournament" card at the top of the league: name, day, a countdown in
 * days and how many players are in. Uses the earliest tournament still in
 * setup. With none, it shows a clearly marked sample so the layout can be
 * judged; sign-ups don't exist in the app yet.
 */
export default function NextTournamentCard({ league }) {
  const navigate = useNavigate()
  const upcoming = (league.tournaments || [])
    .filter(t => t.status !== 'completed' && t.phase === 'setup')
    .map(t => ({ t, day: parseDay(t.date) }))
    .sort((a, b) => (a.day?.getTime() ?? Infinity) - (b.day?.getTime() ?? Infinity))[0]

  const sample = !upcoming
  const name   = sample ? 'Good Vibes #4' : upcoming.t.name
  const day    = sample ? null : upcoming.day
  const days   = day ? daysUntil(day) : 12
  const count  = sample ? 14 : playerCount(upcoming.t)
  const cap    = sample ? 24 : null
  const dayLabel = day
    ? day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : 'Sat, Jan 10'

  return (
    <div
      onClick={() => !sample && navigate(`/league/${league.id}/tournament/${upcoming.t.id}`)}
      className={`relative bg-surface rounded-[18px] p-4 mb-6 ${sample ? '' : 'cursor-pointer hover:bg-alt active:opacity-80 transition-colors'}`}
    >
      {sample && (
        <span className="absolute top-3 right-3 text-[11px] font-bold uppercase tracking-wide text-accent bg-accent/10 px-2 py-0.5 rounded-full">
          Sample
        </span>
      )}
      <div className="text-[13px] font-medium text-dim mb-1">Next tournament</div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[18px] font-bold text-text leading-tight truncate">{name}</div>
          <div className="flex items-center gap-3 mt-1.5 text-[13px] text-dim">
            <span className="flex items-center gap-1"><CalendarDays size={13} />{dayLabel}</span>
            <span className="flex items-center gap-1">
              <Users size={13} />{count}{cap ? `/${cap}` : ''} in
            </span>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="font-display text-[44px] leading-none text-accent">
            {days > 0 ? days : days === 0 ? 'Today' : '–'}
          </div>
          {days > 0 && <div className="text-[12px] text-dim">{days === 1 ? 'day to go' : 'days to go'}</div>}
        </div>
      </div>
      {sample && (
        <>
          <button
            type="button"
            disabled
            className="w-full mt-3 py-2.5 rounded-[12px] border-0 bg-accent text-white text-[15px] font-semibold opacity-60 cursor-not-allowed"
          >
            I'm in
          </button>
          <div className="text-[12px] text-dim mt-2 text-center">
            Sample: there is no tournament in setup and sign-ups don't exist yet
          </div>
        </>
      )}
    </div>
  )
}
