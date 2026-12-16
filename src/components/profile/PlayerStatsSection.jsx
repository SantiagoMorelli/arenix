/**
 * Detailed player stats in the Marcador style. Phones: one list card with a
 * row per part (Serving / Pressure / Strengths / Playstyle) showing its
 * headline number, so all four answers read at a glance; tap a row for the
 * full part in a sheet. "View by tournament" sits under it as a plain row.
 * Explanations are in the "How stats work" sheet (⋯ menu).
 *
 * Laptops: the four parts side by side in a 2-column grid.
 */
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { MarcadorRow, MarcadorEmpty, MarcadorLabel } from '../Marcador'
import { AppSheet } from '../ui-new'
import { SectionHead } from './ProfileParts'
import { PCT } from './profileUtils'
import ServingPanel from './panels/ServingPanel'
import PressurePanel from './panels/PressurePanel'
import StrengthsPanel from './panels/StrengthsPanel'
import PlaystylePanel from './panels/PlaystylePanel'
import { useIsDesktop } from '../../hooks/useMediaQuery'

const PARTS = [
  { id: 'serving',   label: 'Serving',   Panel: ServingPanel   },
  { id: 'pressure',  label: 'Pressure',  Panel: PressurePanel  },
  { id: 'strengths', label: 'Strengths', Panel: StrengthsPanel },
  { id: 'playstyle', label: 'Playstyle', Panel: PlaystylePanel },
]

const SHOT_LABEL = { ace: 'Aces', spike: 'Spikes', block: 'Blocks', tip: 'Tips' }
const TRAIT_LABEL = {
  clutch: 'Clutch', comebackKid: 'Comeback Kid', safeHands: 'Safe Hands',
  gambler: 'Gambler', workhorse: 'Workhorse', metronome: 'Metronome',
}

const MIN_MATCHES = 3

/**
 * The one answer of each part for its summary row: { title, value, note }.
 * `ready` is false when there is nothing to open yet.
 */
function headline(id, s) {
  if ((s?.sampleSize || 0) < MIN_MATCHES) {
    return { ready: false, title: 'Unlocks after 3 scored matches', value: '-' }
  }
  const v = s.value || {}
  if (id === 'serving') {
    if (!v.totalServes) return { ready: false, title: 'No serves logged yet', value: '-' }
    return { ready: true, title: 'Serve win', note: `of ${v.totalServes} serves`, value: PCT(v.serveWinPct) }
  }
  if (id === 'pressure') {
    if (!v.clutchPlayed) return { ready: false, title: 'Not enough close games yet', value: '-' }
    return { ready: true, title: 'Big points won', note: `${v.clutchWon || 0} of ${v.clutchPlayed}`, value: PCT(v.clutchWinPct) }
  }
  if (id === 'strengths') {
    if (!v.totalScoring && !v.totalErrors) return { ready: false, title: 'No scoring logged yet', value: '-' }
    return {
      ready: true,
      title: 'Top shot',
      note: v.topShot ? `${PCT(v.topShotShare)} of points` : null,
      value: SHOT_LABEL[v.topShot] || v.topShot || '-',
    }
  }
  const traits = (v.traits || []).map(t => TRAIT_LABEL[t]).filter(Boolean)
  return { ready: true, title: 'Style', note: traits.join(' · ') || null, value: v.label || 'All-rounder' }
}

/** One summary row: part name, its headline and the big answer. */
function PartRow({ part, stats, onOpen, last }) {
  const h = headline(part.id, stats[part.id])
  const Tag = h.ready ? 'button' : 'div'
  return (
    <Tag
      {...(h.ready ? { type: 'button', onClick: () => onOpen(part.id) } : {})}
      className={`w-full flex items-center gap-3 py-3 min-h-[60px] bg-transparent border-0 text-left ${h.ready ? 'cursor-pointer active:opacity-70' : ''} ${last ? '' : 'border-b border-line'}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <MarcadorLabel className="text-dim">{part.label}</MarcadorLabel>
        <span className={`text-[16px] font-semibold truncate ${h.ready ? 'text-text' : 'text-dim'}`}>{h.title}</span>
        {h.note && <span className="text-[13px] text-dim truncate">{h.note}</span>}
      </span>
      <span className={`font-display text-[30px] leading-none shrink-0 max-w-[45%] truncate ${h.ready ? 'text-text' : 'text-dim'}`}>{h.value}</span>
      {h.ready && <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />}
    </Tag>
  )
}

/** One part as a list card (laptop grid); says so when there are too few matches. */
function PanelCard({ part, stats }) {
  const { Panel } = part
  const enough = (stats[part.id]?.sampleSize || 0) >= MIN_MATCHES
  return (
    <div className="bg-surface rounded-[18px] px-4 min-w-0">
      {enough ? (
        <Panel stats={stats[part.id]} />
      ) : (
        <div className="text-center text-[14px] text-dim py-6">Unlocks after 3 matches scored point by point.</div>
      )}
    </div>
  )
}

export default function PlayerStatsSection({ stats, onOpenDrill }) {
  const [openId, setOpenId] = useState(null)
  const isDesktop = useIsDesktop()
  const hasData = (stats?.totalMatches || 0) > 0
  const canDrill = !!onOpenDrill && (stats?.byTournament?.length || 0) > 0

  if (!hasData) {
    return (
      <section className="mb-6">
        <MarcadorEmpty title="No stats yet" text="Stats show up after the first tournament match." />
      </section>
    )
  }

  const drill = canDrill && (
    <div className="mt-4 flex flex-col border-b border-line">
      <MarcadorRow label="View by tournament" aside={stats.byTournament.length} onClick={onOpenDrill} />
    </div>
  )

  if (isDesktop) {
    return (
      <section className="mb-6">
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 items-start">
          {PARTS.map(p => (
            <div key={p.id} className="min-w-0">
              <SectionHead title={p.label} />
              <PanelCard part={p} stats={stats} />
            </div>
          ))}
        </div>
        {drill}
      </section>
    )
  }

  const open = PARTS.find(p => p.id === openId)

  return (
    <section className="mb-6">
      <div className="bg-surface rounded-[18px] px-4">
        {PARTS.map((p, i) => (
          <PartRow key={p.id} part={p} stats={stats} onOpen={setOpenId} last={i === PARTS.length - 1} />
        ))}
      </div>
      {drill}

      <AppSheet open={!!open} onClose={() => setOpenId(null)} title={open?.label}>
        {open && <open.Panel stats={stats[open.id]} />}
      </AppSheet>
    </section>
  )
}
