import { useState } from 'react'
import LabTabs from './LabTabs'
import LabSectionTitle from './LabSectionTitle'
import { LabMatchList } from './LabMatchCard'

const ORDER = { live: 0, upcoming: 1, final: 2 }

export default function LabMatchesTab({ dir, t, admin }) {
  const [sub, setSub] = useState('A')
  const items = [...t.groups.map(g => ({ id: g.id, label: g.name })), { id: 'ko', label: 'Knockout' }]

  const group = t.groups.find(g => g.id === sub)
  const matches = group
    ? [...group.matches].sort((x, y) => ORDER[x.status] - ORDER[y.status])
    : t.knockout.flatMap(r => r.matches.map(m => ({ ...m, round: r.name })))

  const now = matches.filter(m => m.status !== 'final')
  const done = matches.filter(m => m.status === 'final')
  const labelFor = m => m.round || null

  return (
    <div className={dir === 'dense' ? 'px-3' : 'px-4'}>
      <LabTabs dir={dir} items={items} active={sub} onChange={setSub} size="sub" />
      {now.length > 0 && (
        <>
          <LabSectionTitle dir={dir}>Up next</LabSectionTitle>
          <LabMatchList dir={dir} matches={now} teams={t.teams} labelFor={labelFor} canScore={admin} />
        </>
      )}
      {done.length > 0 && (
        <>
          <LabSectionTitle dir={dir}>Results</LabSectionTitle>
          <LabMatchList dir={dir} matches={done} teams={t.teams} labelFor={labelFor} />
        </>
      )}
    </div>
  )
}
