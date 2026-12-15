/**
 * StyleLab — hidden page to compare style directions for the tournament screen.
 * Route: /style-lab (not linked anywhere). Uses static sample data only:
 * no Supabase, no auth, nothing in the real app changes.
 *
 * URL keeps the choice so a link opens the same view:
 *   /style-lab?d=clean|dense|beach|tidy&light=1&admin=1&tab=matches
 */
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import '../components/stylelab/labStyles.css'
import { DIRECTIONS, LAB_FONTS_HREF } from '../components/stylelab/directions'
import { SAMPLE_TOURNAMENT } from '../components/stylelab/sampleTournament'
import LabControls from '../components/stylelab/LabControls'
import LabHeader from '../components/stylelab/LabHeader'
import LabTabs from '../components/stylelab/LabTabs'
import LabStandingsTab from '../components/stylelab/LabStandingsTab'
import LabMatchesTab from '../components/stylelab/LabMatchesTab'

const TABS = [
  { id: 'standings', label: 'Standings' },
  { id: 'matches', label: 'Matches' },
]

function useLabFonts() {
  useEffect(() => {
    if (document.querySelector('link[data-style-lab-fonts]')) return
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = LAB_FONTS_HREF
    link.dataset.styleLabFonts = '1'
    document.head.appendChild(link)
  }, [])
}

export default function StyleLab() {
  useLabFonts()
  const [params, setParams] = useSearchParams()
  const dir = DIRECTIONS.some(d => d.key === params.get('d')) ? params.get('d') : 'clean'
  const light = params.get('light') === '1'
  const admin = params.get('admin') === '1'
  const tab = params.get('tab') === 'matches' ? 'matches' : 'standings'

  const set = (key, value) => {
    const next = new URLSearchParams(params)
    if (value === null || value === false) next.delete(key)
    else next.set(key, value === true ? '1' : value)
    setParams(next, { replace: true })
  }

  const t = SAMPLE_TOURNAMENT

  return (
    <div className="min-h-screen bg-zinc-950">
      <div className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-zinc-950">
        <LabControls
          dirKey={dir}
          onDir={d => set('d', d)}
          light={light}
          onLight={v => set('light', v)}
          admin={admin}
          onAdmin={v => set('admin', v)}
        />
      </div>

      <div className={`lab-root lab-${dir} ${light ? 'lab-light' : ''} min-h-screen bg-(--l-bg) text-(--l-text) pb-16 max-w-[480px] mx-auto`}>
        <LabHeader dir={dir} t={t} admin={admin} />
        <LabTabs dir={dir} items={TABS} active={tab} onChange={id => set('tab', id === 'standings' ? null : id)} />
        <div className={dir === 'dense' ? 'pt-3' : ''}>
          {tab === 'standings'
            ? <LabStandingsTab dir={dir} t={t} admin={admin} />
            : <LabMatchesTab dir={dir} t={t} admin={admin} />}
        </div>
      </div>
    </div>
  )
}
