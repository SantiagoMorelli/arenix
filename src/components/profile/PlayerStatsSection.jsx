/**
 * Detailed player stats: 4 sub-tabs (Serving / Pressure / Strengths /
 * Playstyle), a "View by tournament" drill-down and a clipboard export.
 * Help comes from the screen's one (?) toggle, passed in as `helpMode`.
 *
 * Laptops: the four panels side by side in a 2-column grid (no sub-tabs).
 */
import { useState } from 'react'
import { Clipboard, ChevronRight } from 'lucide-react'
import { InfoPanel } from '../stats/StatInfo'
import SectionTitle from '../tournament/SectionTitle'
import SegmentedTabs from '../tournament/SegmentedTabs'
import { PROFILE_EXPLANATIONS } from './profileExplanations'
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

export default function PlayerStatsSection({ stats, onOpenDrill, onExport, helpMode = false }) {
  const [tab, setTab] = useState('serving')
  const isDesktop = useIsDesktop()
  const hasData = (stats?.totalMatches || 0) > 0

  return (
    <section className="mb-6">
      <SectionTitle
        aside={hasData && onExport ? (
          <button
            type="button"
            onClick={onExport}
            aria-label="Copy stats for AI coach"
            className="flex items-center gap-1.5 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer hover:opacity-80"
          >
            <Clipboard size={15} />
            Copy for coach
          </button>
        ) : null}
      >
        Player stats
      </SectionTitle>

      <InfoPanel open={helpMode}>
        {PROFILE_EXPLANATIONS.playerStats}
      </InfoPanel>

      {hasData && isDesktop ? (
        <>
          <div className="grid grid-cols-2 gap-3 items-start">
            {SUB_TABS.map(t => (
              <PanelCard key={t.id} id={t.id} label={t.label} stats={stats} helpMode={helpMode} />
            ))}
          </div>

          {onOpenDrill && (stats.byTournament?.length || 0) > 0 && (
            <button
              type="button"
              onClick={onOpenDrill}
              className="mt-3 flex items-center justify-between gap-6 bg-surface rounded-[18px] px-4 min-h-[52px] cursor-pointer border-0 transition-colors hover:bg-alt/60"
            >
              <span className="text-[15px] font-semibold text-text">View by tournament</span>
              <ChevronRight size={18} className="text-dim" />
            </button>
          )}
        </>
      ) : hasData ? (
        <>
          <SegmentedTabs items={SUB_TABS} active={tab} onChange={setTab} size="sub" className="mb-3" />

          <InfoPanel open={helpMode}>
            {TAB_EXPLANATION[tab]}
          </InfoPanel>

          <div className="bg-surface rounded-[18px] p-4">
            {tab === 'serving'    && <ServingPanel    stats={stats.serving}   helpMode={helpMode} />}
            {tab === 'pressure'   && <PressurePanel   stats={stats.pressure}  helpMode={helpMode} />}
            {tab === 'strengths'  && <StrengthsPanel  stats={stats.strengths} helpMode={helpMode} />}
            {tab === 'playstyle'  && <PlaystylePanel  stats={stats.playstyle} helpMode={helpMode} />}
          </div>

          {onOpenDrill && (stats.byTournament?.length || 0) > 0 && (
            <button
              type="button"
              onClick={onOpenDrill}
              className="w-full mt-2 flex items-center justify-between bg-surface rounded-[18px] px-4 min-h-[52px] cursor-pointer border-0 active:opacity-80 transition-opacity"
            >
              <span className="text-[15px] font-semibold text-text">View by tournament</span>
              <ChevronRight size={18} className="text-dim" />
            </button>
          )}
        </>
      ) : (
        <div className="bg-surface rounded-[18px] py-8 px-4 text-center text-[14px] text-dim">
          Play your first tournament match to unlock stats.
        </div>
      )}
    </section>
  )
}

const PANELS = {
  serving:   ServingPanel,
  pressure:  PressurePanel,
  strengths: StrengthsPanel,
  playstyle: PlaystylePanel,
}

/** One stats panel as its own card, with its title (laptops). */
function PanelCard({ id, label, stats, helpMode }) {
  const Panel = PANELS[id]
  const panelStats = stats[id]
  // The panels draw nothing under 3 matches; say so instead of an empty card.
  const enough = (panelStats?.sampleSize || 0) >= 3
  return (
    <div className="bg-surface rounded-[18px] p-4 min-w-0">
      <h3 className="m-0 mb-3 text-[16px] font-bold tracking-tight text-text">{label}</h3>
      <InfoPanel open={helpMode}>{TAB_EXPLANATION[id]}</InfoPanel>
      {enough ? (
        <Panel stats={panelStats} helpMode={helpMode} />
      ) : (
        <div className="text-center text-[14px] text-dim py-6">Not enough matches yet.</div>
      )}
    </div>
  )
}
