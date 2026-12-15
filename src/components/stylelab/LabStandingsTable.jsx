/**
 * Group standings, one layout per direction.
 * `qualify` = how many teams go through; they get a marker, not a background.
 */
const fmtPd = pd => (pd > 0 ? `+${pd}` : `${pd}`)

export default function LabStandingsTable({ dir, rows, teams, qualify }) {
  const data = rows.map((r, i) => ({ ...r, rank: i + 1, pd: r.pf - r.pa, team: teams[r.team], q: i < qualify }))

  if (dir === 'clean' || dir === 'mix') {
    // Few columns, big numbers. PF/PA left out: PD already says it.
    return (
      <div className="bg-(--l-surface) rounded-(--l-radius) px-4 py-1">
        <div className="flex items-center h-9 text-[12px] font-semibold text-(--l-dim)">
          <span className="w-6">#</span>
          <span className="flex-1">Team</span>
          <span className="w-8 text-center">P</span>
          <span className="w-8 text-center">W</span>
          <span className="w-10 text-center">+/-</span>
          <span className="w-10 text-right">Pts</span>
        </div>
        {data.map(r => (
          <div key={r.rank} className="flex items-center min-h-14 border-t border-(--l-line)">
            <span className={`w-6 text-[15px] font-semibold ${r.q ? 'text-(--l-qualify)' : 'text-(--l-dim)'}`}>{r.rank}</span>
            <div className="flex-1 min-w-0 py-2">
              <div className="text-[16px] font-semibold text-(--l-text) truncate">{r.team.name}</div>
              <div className="text-[13px] text-(--l-dim) truncate">{r.team.players.join(' · ')}</div>
            </div>
            <span className="w-8 text-center text-[15px] text-(--l-dim)">{r.p}</span>
            <span className="w-8 text-center text-[15px] text-(--l-text)">{r.w}</span>
            <span className="w-10 text-center text-[15px] text-(--l-dim)">{fmtPd(r.pd)}</span>
            <span className={`w-10 text-right ${dir === 'mix' ? 'lab-display text-[26px] leading-none text-(--l-accent)' : 'text-[17px] font-bold text-(--l-text)'}`}>{r.pts}</span>
          </div>
        ))}
      </div>
    )
  }

  if (dir === 'dense') {
    // Full table with a qualification bar on the left edge and a legend.
    return (
      <div className="bg-(--l-surface) rounded-(--l-radius) overflow-hidden">
        <div className="flex items-center h-9 px-3 text-[12px] font-semibold text-(--l-dim) bg-(--l-surface2)">
          <span className="w-6">#</span>
          <span className="flex-1">Team</span>
          {['P', 'W', 'L', 'PF', 'PA'].map(h => <span key={h} className="w-7 text-center">{h}</span>)}
          <span className="w-9 text-center">+/-</span>
          <span className="w-8 text-right">Pts</span>
        </div>
        {data.map(r => (
          <div key={r.rank} className="relative flex items-center h-12 px-3 border-t border-(--l-line)">
            {r.q && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-(--l-qualify)" />}
            <span className="w-6 text-[13px] font-semibold text-(--l-dim)">{r.rank}</span>
            <div className="flex-1 min-w-0 pr-1">
              <div className="text-[14px] font-semibold text-(--l-text) truncate leading-tight">{r.team.name}</div>
              <div className="text-[12px] text-(--l-dim) truncate leading-tight">{r.team.players.join(', ')}</div>
            </div>
            {[r.p, r.w, r.l, r.pf, r.pa].map((v, i) => <span key={i} className="w-7 text-center text-[13px] text-(--l-text)">{v}</span>)}
            <span className="w-9 text-center text-[13px] text-(--l-dim)">{fmtPd(r.pd)}</span>
            <span className="w-8 text-right text-[14px] font-bold text-(--l-text)">{r.pts}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 px-3 h-9 border-t border-(--l-line) text-[12px] text-(--l-dim)">
          <span className="w-2.5 h-2.5 rounded-full bg-(--l-qualify)" /> Knockout
        </div>
      </div>
    )
  }

  if (dir === 'beach') {
    // Ranking list: big condensed rank, record and points.
    return (
      <div className="flex flex-col gap-2">
        {data.map(r => (
          <div key={r.rank} className="flex items-center gap-3 bg-(--l-surface) rounded-(--l-radius) px-4 py-3">
            <span className={`lab-display w-8 text-[36px] font-extrabold leading-none ${r.q ? 'text-(--l-accent)' : 'text-(--l-dim)'}`}>{r.rank}</span>
            <div className="flex-1 min-w-0">
              <div className="lab-display text-[21px] font-bold uppercase leading-tight text-(--l-text) truncate">{r.team.name}</div>
              <div className="text-[13px] text-(--l-dim) truncate">{r.team.players.join(' & ')}</div>
            </div>
            <div className="text-right">
              <div className="lab-display text-[28px] font-extrabold leading-none text-(--l-text)">{r.pts}<span className="text-[15px] text-(--l-dim) ml-1">PTS</span></div>
              <div className="text-[13px] text-(--l-dim)">{r.w}–{r.l} · {fmtPd(r.pd)}</div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  // tidy: today's columns, fixed sizes, no green/red noise.
  return (
    <div className="bg-(--l-surface) rounded-(--l-radius) border border-(--l-line) overflow-hidden">
      <div className="flex items-center h-9 px-4 text-[12px] font-semibold text-(--l-dim) uppercase bg-(--l-surface2)">
        <span className="w-6">#</span>
        <span className="flex-1">Team</span>
        <span className="w-7 text-center">W</span>
        <span className="w-7 text-center">L</span>
        <span className="w-9 text-center">PD</span>
        <span className="w-9 text-right">Pts</span>
      </div>
      {data.map(r => (
        <div key={r.rank} className="flex items-center min-h-14 px-4 border-t border-(--l-line)">
          <span className={`w-6 text-[15px] font-bold ${r.q ? 'text-(--l-accent)' : 'text-(--l-dim)'}`}>{r.rank}</span>
          <div className="flex-1 min-w-0 py-2">
            <div className="text-[15px] font-semibold text-(--l-text) truncate">{r.team.name}</div>
            <div className="text-[12px] text-(--l-dim) truncate">{r.team.players.join(' · ')}</div>
          </div>
          <span className="w-7 text-center text-[15px] text-(--l-text)">{r.w}</span>
          <span className="w-7 text-center text-[15px] text-(--l-text)">{r.l}</span>
          <span className="w-9 text-center text-[15px] text-(--l-dim)">{fmtPd(r.pd)}</span>
          <span className="lab-display w-9 text-right text-[24px] leading-none text-(--l-accent)">{r.pts}</span>
        </div>
      ))}
    </div>
  )
}
