import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { AppSheet } from '../../ui-new'
import { MarcadorLabel } from '../../Marcador'
import { PanelLead, PanelGroup } from '../ProfileParts'
import { sampleNote } from '../profileUtils'

const PCT = (n) => `${Math.round((n || 0) * 100)}%`

const STYLE_META = {
  Aggressor:     { bar: 'bg-success', desc: 'High spike share — relies on power and finishing.' },
  Server:        { bar: 'bg-accent',  desc: 'Strong serving — wins points off the line.' },
  Defender:      { bar: 'bg-free',    desc: 'Wall-and-dig — converts defense into points.' },
  Finesse:       { bar: 'bg-accent',  desc: 'Tip-dominant — wins with placement and touch.' },
  'All-rounder': { bar: 'bg-text',    desc: 'Balanced contribution across shot types.' },
}

const TRAIT_META = {
  clutch: {
    label: 'Clutch',
    desc: 'Ice in the veins. When the set is on the line, you win the big points.',
    how:  'Win 60%+ of the points you play in the final stretch of a set (20+ clutch points logged).',
  },
  comebackKid: {
    label: 'Comeback Kid',
    desc: 'Never out of it. You do your best scoring when your team is behind.',
    how:  'Average 1.5+ comeback points per match, scored while trailing (5+ matches).',
  },
  safeHands: {
    label: 'Safe Hands',
    desc: 'Mistakes? Barely. You almost never hand the other team free points.',
    how:  'Keep your error rate at 20% or below across 25+ shot attempts.',
  },
  gambler: {
    label: 'Gambler',
    desc: 'High risk, high reward. You go for the bold shot and live with the misses.',
    how:  'An error rate of 40%+ across 25+ attempts — bold shot selection.',
  },
  workhorse: {
    label: 'Workhorse',
    desc: 'The engine of the team. A huge share of the scoring runs through you.',
    how:  'Score 55%+ of your team’s points on average (5+ matches).',
  },
  metronome: {
    label: 'Metronome',
    desc: 'Same player, every match. Your scoring output barely wavers.',
    how:  'Hold a consistency score of 0.85+ across 6+ matches.',
  },
}

/** One spectrum row: label and value, a track with a marker, the two poles. */
function Gauge({ label, valueText, value, leftLabel, rightLabel, gradient, last }) {
  const pct = Math.max(0, Math.min(1, value || 0)) * 100
  return (
    <div className={`py-3 ${last ? '' : 'border-b border-line'}`}>
      <div className="flex items-baseline justify-between gap-3 mb-2.5">
        <span className="text-[15px] font-semibold text-text">{label}</span>
        <span className="font-display text-[26px] leading-none text-text">{valueText}</span>
      </div>
      <div className="relative h-[6px] rounded-full bg-alt">
        {gradient && <div className="absolute inset-0 rounded-full opacity-80 bg-gradient-to-r from-success via-accent to-error" />}
        <span
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 block w-3.5 h-3.5 rounded-full border-2 border-surface bg-text"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between mt-1.5 text-[12px] text-dim">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  )
}

/**
 * Playstyle: your style in big type with one line on what it means, your
 * traits as rows (tap for how you earn each), the risk and consistency
 * gauges, and your scoring share over the last matches.
 * Renders rows for a Marcador list card (px-4 is on the card).
 */
export default function PlaystylePanel({ stats }) {
  const [openTrait, setOpenTrait] = useState(null)
  if (!stats || (stats.sampleSize || 0) < 3) return null
  const value = stats.value || {}
  const openMeta = openTrait ? TRAIT_META[openTrait] : null
  const meta = STYLE_META[value.label] || STYLE_META['All-rounder']
  const traits = (value.traits || []).filter(id => TRAIT_META[id])
  const sample = sampleNote(stats)

  // Per-match scoring share mini-chart
  const matches = (value.consistencyByMatch || []).slice(-12) // last 12 matches
  const maxShare = Math.max(0.01, ...matches.map(m => m.share))
  const avgShare = matches.length
    ? matches.reduce((s, m) => s + m.share, 0) / matches.length
    : 0
  const peakShare = matches.length ? Math.max(...matches.map(m => m.share)) : 0

  return (
    <div>
      <PanelLead label={sample ? `Style · ${sample}` : 'Style'} value={value.label || 'All-rounder'}>
        <p className="m-0 text-[14px] text-dim leading-snug">{meta.desc}</p>
      </PanelLead>

      {traits.length > 0 && (
        <>
          <PanelGroup>Traits</PanelGroup>
          {traits.map(id => {
            const t = TRAIT_META[id]
            return (
              <button
                key={id}
                type="button"
                onClick={() => setOpenTrait(id)}
                className="w-full flex items-center gap-3 py-3 bg-transparent border-0 border-b border-line text-left cursor-pointer active:opacity-70"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-semibold text-text">{t.label}</span>
                  <span className="block text-[13px] text-dim truncate mt-0.5">{t.desc}</span>
                </span>
                <ChevronRight size={18} className="text-dim shrink-0 -mr-1" />
              </button>
            )
          })}
        </>
      )}

      {/* Trait detail sheet */}
      <AppSheet open={!!openMeta} onClose={() => setOpenTrait(null)} title={openMeta?.label}>
        {openMeta && (
          <div className="pb-1">
            <p className="m-0 text-[16px] text-text leading-snug mb-5">{openMeta.desc}</p>
            <div className="border-t border-line pt-4">
              <MarcadorLabel className="text-dim mb-1.5">How you earn it</MarcadorLabel>
              <p className="m-0 text-[15px] text-text leading-relaxed">{openMeta.how}</p>
            </div>
          </div>
        )}
      </AppSheet>

      <Gauge
        label="Risk"
        value={value.riskProfile}
        valueText={PCT(value.riskProfile)}
        leftLabel="Safe"
        rightLabel="Gambler"
        gradient
      />
      <Gauge
        label="Consistency"
        value={value.consistency}
        valueText={(value.consistency || 0).toFixed(2)}
        leftLabel="Streaky"
        rightLabel="Metronome"
        last={matches.length === 0}
      />

      {/* Mini bar chart of recent matches */}
      {matches.length > 0 && (
        <div className="pb-4">
          <PanelGroup aside={`avg ${PCT(avgShare)} · peak ${PCT(peakShare)}`}>
            Scoring share · last {matches.length}
          </PanelGroup>
          {/* Bars share one reference frame with the average line */}
          <div className="relative flex items-end gap-1 h-[56px] mt-2">
            <div
              className="absolute left-0 right-0 border-t border-dashed border-line z-10"
              style={{ bottom: `${(avgShare / maxShare) * 100}%` }}
            />
            {matches.map((m, i) => (
              <div
                key={i}
                className={`flex-1 rounded-sm ${m.share > 0 ? meta.bar : 'bg-alt'}`}
                style={{ height: `${Math.max(4, (m.share / maxShare) * 100)}%` }}
                title={`${PCT(m.share)} (${m.points} pts)`}
              />
            ))}
          </div>
          {/* Points-per-match labels, aligned under each bar */}
          <div className="flex gap-1 mt-1.5">
            {matches.map((m, i) => (
              <span key={i} className="flex-1 text-center text-[12px] text-dim leading-none">{m.points}</span>
            ))}
          </div>
          <div className="text-[13px] text-dim mt-2">Points you scored in each match; the dashed line is your average share.</div>
        </div>
      )}
    </div>
  )
}
