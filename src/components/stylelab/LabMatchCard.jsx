import { matchWinner } from './sampleTournament'

const TBD = { name: 'TBD', players: [] }

function statusText(m) {
  if (m.status === 'final') return 'Final'
  if (m.status === 'live') return 'Live'
  return m.time
}

function StatusLabel({ m, className = '' }) {
  if (m.status === 'live') {
    return (
      <span className={`text-(--l-live) font-semibold flex items-center gap-1.5 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-(--l-live) dot-pulse" /> Live
      </span>
    )
  }
  return <span className={`${m.status === 'final' ? 'text-(--l-dim)' : 'text-(--l-text)'} font-semibold ${className}`}>{statusText(m)}</span>
}

/** One match, in all its states (upcoming, live, final), one layout per direction. */
export default function LabMatchCard({ dir, m, teams, label, canScore }) {
  const a = teams[m.t1] || TBD
  const b = teams[m.t2] || TBD
  const winner = matchWinner(m)
  const hasScore = m.status !== 'upcoming'
  const ready = m.status === 'upcoming' && m.t1 && m.t2
  const tone = id => (!winner || winner === id ? 'text-(--l-text)' : 'text-(--l-dim)')
  const meta = [label, m.court].filter(Boolean).join(' · ')

  if (dir === 'clean' || dir === 'mix') {
    const row = (team, id, score) => (
      <div className="flex items-center gap-3 py-1">
        <div className="flex-1 min-w-0">
          <div className={`text-[17px] font-semibold truncate ${tone(id)}`}>{team.name}</div>
          {team.players.length > 0 && <div className="text-[13px] text-(--l-dim) truncate">{team.players.join(' · ')}</div>}
        </div>
        {hasScore && <div className={`leading-none ${dir === 'mix' ? 'lab-display text-[38px]' : 'text-[28px] font-bold'} ${tone(id)}`}>{score}</div>}
      </div>
    )
    return (
      <div className="bg-(--l-surface) rounded-(--l-radius) px-4 py-3">
        <div className="flex items-center justify-between text-[13px] mb-1">
          <span className="text-(--l-dim)">{meta}</span>
          <StatusLabel m={m} />
        </div>
        {row(a, m.t1, m.s1)}
        {row(b, m.t2, m.s2)}
        {canScore && ready && (
          <button className="mt-2 w-full h-11 rounded-xl border-0 bg-(--l-surface2) text-(--l-accent) text-[15px] font-semibold cursor-pointer">
            Start match
          </button>
        )}
      </div>
    )
  }

  if (dir === 'dense') {
    const row = (team, id, score) => (
      <div className="flex items-center gap-2 h-6">
        <span className={`text-[14px] truncate ${winner === id ? 'font-bold' : 'font-medium'} ${tone(id)}`}>{team.name}</span>
        {team.players.length > 0 && <span className="text-[12px] text-(--l-dim) truncate">{team.players.join(', ')}</span>}
        <span className="flex-1" />
        {hasScore && <span className={`text-[15px] font-bold w-7 text-right ${m.status === 'live' ? 'text-(--l-live)' : tone(id)}`}>{score}</span>}
      </div>
    )
    return (
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div className="w-11 shrink-0 text-center text-[12px] leading-tight">
          {m.status === 'final' ? <span className="text-(--l-dim) font-semibold">FT</span>
            : m.status === 'live' ? <span className="text-(--l-live) font-bold">LIVE</span>
            : <span className="text-(--l-text) font-semibold">{m.time}</span>}
          <div className="text-[11px] text-(--l-dim) mt-0.5">{m.court?.replace('Court ', 'C')}</div>
        </div>
        <div className="flex-1 min-w-0 border-l border-(--l-line) pl-3">
          {row(a, m.t1, m.s1)}
          {row(b, m.t2, m.s2)}
        </div>
        {canScore && ready && (
          <button className="shrink-0 h-9 px-3 rounded-lg border border-(--l-accent) bg-transparent text-(--l-accent) text-[13px] font-semibold cursor-pointer">
            Start
          </button>
        )}
      </div>
    )
  }

  if (dir === 'beach') {
    const side = (team, id, align) => (
      <div className={`flex-1 min-w-0 ${align}`}>
        <div className={`lab-display text-[22px] font-bold uppercase leading-tight ${tone(id)}`}>{team.name}</div>
        {team.players.length > 0 && <div className="text-[13px] text-(--l-dim) leading-snug">{team.players.join(' & ')}</div>}
      </div>
    )
    return (
      <div className={`bg-(--l-surface) rounded-(--l-radius) p-4 ${m.status === 'live' ? 'ring-2 ring-(--l-live)' : ''}`}>
        <div className="flex items-center justify-between mb-3">
          <span className="lab-display text-[15px] font-semibold uppercase tracking-wider text-(--l-dim)">{meta}</span>
          <StatusLabel m={m} className="lab-display text-[16px] uppercase tracking-wide" />
        </div>
        <div className="flex items-center gap-3">
          {side(a, m.t1, 'text-left')}
          <div className={`lab-display shrink-0 font-extrabold leading-none ${hasScore ? 'text-[48px]' : 'text-[26px] text-(--l-dim)'} ${m.status === 'live' ? 'text-(--l-live)' : 'text-(--l-text)'}`}>
            {hasScore ? `${m.s1}–${m.s2}` : 'VS'}
          </div>
          {side(b, m.t2, 'text-right')}
        </div>
        {canScore && ready && (
          <button className="lab-display mt-4 w-full h-12 rounded-full border-0 bg-(--l-accent) text-(--l-on-accent) text-[19px] font-bold uppercase tracking-wide cursor-pointer">
            Start match
          </button>
        )}
      </div>
    )
  }

  // tidy
  const side = (team, id, align) => (
    <div className={`flex-1 min-w-0 ${align}`}>
      <div className={`text-[15px] font-semibold truncate ${winner === id ? 'text-(--l-accent)' : tone(id)}`}>{team.name}</div>
      {team.players.length > 0 && <div className="text-[12px] text-(--l-dim) truncate">{team.players.join(' · ')}</div>}
    </div>
  )
  return (
    <div className="bg-(--l-surface) rounded-(--l-radius) border border-(--l-line) px-4 py-3">
      <div className="flex items-center justify-between text-[12px] mb-2">
        <span className="font-semibold text-(--l-dim) uppercase tracking-wide">{meta}</span>
        <StatusLabel m={m} />
      </div>
      <div className="flex items-center gap-3">
        {side(a, m.t1, 'text-left')}
        <div className="lab-display shrink-0 text-[30px] leading-none text-(--l-text)">
          {hasScore ? `${m.s1} – ${m.s2}` : <span className="text-(--l-dim) text-[22px]">VS</span>}
        </div>
        {side(b, m.t2, 'text-right')}
      </div>
      {canScore && ready && (
        <button className="mt-3 w-full h-11 rounded-xl border-0 bg-(--l-accent) text-(--l-on-accent) text-[14px] font-bold cursor-pointer">
          Start match
        </button>
      )}
    </div>
  )
}

/** A list of matches: grouped in one card for `dense`, stacked cards otherwise. */
export function LabMatchList({ dir, matches, teams, labelFor, canScore }) {
  if (dir === 'dense') {
    return (
      <div className="bg-(--l-surface) rounded-(--l-radius) divide-y divide-(--l-line) overflow-hidden">
        {matches.map(m => <LabMatchCard key={m.id} dir={dir} m={m} teams={teams} label={labelFor?.(m)} canScore={canScore} />)}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2.5">
      {matches.map(m => <LabMatchCard key={m.id} dir={dir} m={m} teams={teams} label={labelFor?.(m)} canScore={canScore} />)}
    </div>
  )
}
