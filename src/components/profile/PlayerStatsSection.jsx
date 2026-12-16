/**
 * Detailed player stats in the Marcador style: one pill per panel (Serving /
 * Pressure / Strengths / Playstyle) and the chosen panel as one list card —
 * a big headline number, then one row per stat. "View by tournament" and the
 * clipboard export sit under it as plain rows. The explanation is one tap
 * away next to the title.
 *
 * Laptops: the four panels side by side in a 2-column grid (no pills).
 */
import { useState } from 'react'
import { MarcadorPills, MarcadorRow, MarcadorEmpty } from '../Marcador'
import { PROFILE_EXPLANATIONS } from './profileExplanations'
import { SectionHead } from './ProfileParts'
import ServingPanel from './panels/ServingPanel'
import PressurePanel from './panels/PressurePanel'
import StrengthsPanel from './panels/StrengthsPanel'
import PlaystylePanel from './panels/PlaystylePanel'
import { useIsDesktop } from '../../hooks/useMediaQuery'

const SUB_TABS = [
  { id: 'serving',    label: 'Serving'    },
  { id: 'pressure',   label: 'Pressure'   },
  { id: 'strengths',  label: 'Strengths'  },
  { id: 'playstyle',  label: 'Playstyle'  },
]

const TAB_EXPLANATION = {
  serving:   PROFILE_EXPLANATIONS.serving,
  pressure:  PROFILE_EXPLANATIONS.pressure,
  strengths: PROFILE_EXPLANATIONS.strengths,
  playstyle: PROFILE_EXPLANATIONS.playstyle,
}

const PANELS = {
  serving:   ServingPanel,
  pressure:  PressurePanel,
  strengths: StrengthsPanel,
  playstyle: PlaystylePanel,
}

/** One panel as a list card; says so when there are too few matches. */
function PanelCard({ id, stats }) {
  const Panel = PANELS[id]
  const panelStats = stats[id]
  // The panels draw nothing under 3 matches; say so instead of an empty card.
  const enough = (panelStats?.sampleSize || 0) >= 3
  return (
    <div className="bg-surface rounded-[18px] px-4 min-w-0">
      {enough ? (
        <Panel stats={panelStats} />
      ) : (
        <div className="text-center text-[14px] text-dim py-6">Not enough matches yet. Play 3 to see this.</div>
      )}
    </div>
  )
}

export default function PlayerStatsSection({ stats, onOpenDrill, onExport }) {
  const [tab, setTab] = useState('serving')
  const isDesktop = useIsDesktop()
  const hasData = (stats?.totalMatches || 0) > 0
  const canDrill = !!onOpenDrill && (stats?.byTournament?.length || 0) > 0
  const canExport = hasData && !!onExport

  const actions = (canDrill || canExport) && (
    <div className="mt-4 flex flex-col border-b border-line">
      {canDrill && (
        <MarcadorRow label="View by tournament" aside={stats.byTournament.length} onClick={onOpenDrill} />
      )}
      {canExport && <MarcadorRow label="Copy stats for an AI coach" onClick={onExport} />}
    </div>
  )

  if (!hasData) {
    return (
      <section className="mb-6">
        <SectionHead title="Player stats" />
        <MarcadorEmpty title="No stats yet" text="Play your first tournament match to unlock stats." />
      </section>
    )
  }

  if (isDesktop) {
    return (
      <section className="mb-6">
        <SectionHead title="Player stats" explain={PROFILE_EXPLANATIONS.playerStats} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 items-start">
          {SUB_TABS.map(t => (
            <div key={t.id} className="min-w-0">
              <SectionHead title={t.label} explain={TAB_EXPLANATION[t.id]} />
              <PanelCard id={t.id} stats={stats} />
            </div>
          ))}
        </div>
        {actions}
      </section>
    )
  }

  return (
    <section className="mb-6">
      <SectionHead
        title="Player stats"
        explain={<>{PROFILE_EXPLANATIONS.playerStats} {TAB_EXPLANATION[tab]}</>}
      />
      <MarcadorPills items={SUB_TABS} active={tab} onChange={setTab} className="mb-3" />
      <PanelCard id={tab} stats={stats} />
      {actions}
    </section>
  )
}
