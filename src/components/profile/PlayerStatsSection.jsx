/**
 * Detailed player stats: 4 sub-tabs (Serving / Pressure / Strengths /
 * Playstyle), a "View by tournament" drill-down and a clipboard export.
 * Help comes from the screen's one (?) toggle, passed in as `helpMode`.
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
  const hasData = (stats?.totalMatches || 0) > 0

  return (
    <section className="mb-6">
      <SectionTitle
        aside={hasData && onExport ? (
          <button
            type="button"
            onClick={onExport}
            aria-label="Copy stats for AI coach"
            className="flex items-center gap-1.5 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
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

      {hasData ? (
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
