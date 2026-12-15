import { Zap } from 'lucide-react'
import LabSectionTitle from './LabSectionTitle'
import LabStandingsTable from './LabStandingsTable'
import { LabMatchList } from './LabMatchCard'

function AdminAction({ dir }) {
  const cls = {
    clean: 'h-12 rounded-xl bg-(--l-accent) text-(--l-on-accent) text-[16px] font-semibold',
    mix: 'h-12 rounded-xl bg-(--l-accent) text-(--l-on-accent) text-[16px] font-bold',
    dense: 'h-11 rounded-lg bg-(--l-accent) text-(--l-on-accent) text-[14px] font-semibold',
    beach: 'lab-display h-13 rounded-full bg-(--l-accent) text-(--l-on-accent) text-[20px] font-bold uppercase tracking-wide',
    tidy: 'h-12 rounded-xl bg-(--l-accent) text-(--l-on-accent) text-[15px] font-bold',
  }[dir]
  return (
    <div className="mt-6">
      <button className={`w-full border-0 cursor-pointer flex items-center justify-center gap-2 ${cls}`}>
        <Zap size={18} /> Generate knockout
      </button>
      <div className="text-[13px] text-(--l-dim) text-center mt-2">3 group matches left</div>
    </div>
  )
}

export default function LabStandingsTab({ dir, t, admin }) {
  return (
    <div className={dir === 'dense' ? 'px-3' : 'px-4'}>
      {t.groups.map(g => (
        <div key={g.id}>
          <LabSectionTitle dir={dir} aside={dir === 'clean' || dir === 'mix' ? `Top ${t.qualifyPerGroup} go through` : null}>
            {g.name}
          </LabSectionTitle>
          <LabStandingsTable dir={dir} rows={g.standings} teams={t.teams} qualify={t.qualifyPerGroup} />
        </div>
      ))}

      <LabSectionTitle dir={dir}>Knockout</LabSectionTitle>
      {t.knockout.map(round => (
        <div key={round.id} className="mb-3">
          <div className="text-[13px] font-semibold text-(--l-dim) mb-1.5">{round.name}</div>
          <LabMatchList dir={dir} matches={round.matches} teams={t.teams} labelFor={m => (m.seed1 ? `${m.seed1} v ${m.seed2}` : null)} />
        </div>
      ))}

      {admin && <AdminAction dir={dir} />}
    </div>
  )
}
