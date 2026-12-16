import SplitBar from '../../stats/SplitBar'
import { PanelLead, StatLine } from '../ProfileParts'
import { sampleNote } from '../profileUtils'

const PCT = (n) => `${Math.round((n || 0) * 100)}%`

/**
 * Serving: how often your team wins the point on your serve (big number),
 * where the serves went (one bar), then aces, errors, runs and best set.
 * Renders rows for a Marcador list card (px-4 is on the card).
 */
export default function ServingPanel({ stats }) {
  if (!stats || (stats.sampleSize || 0) < 3) return null
  const value = stats.value || {}
  if (value.totalServes === 0) {
    return <div className="text-center text-[14px] text-dim py-6">No serves recorded yet.</div>
  }

  // Every serve falls into exactly one outcome bucket (these sum to totalServes).
  const wonNonAce = Math.max(0, (value.serveWins || 0) - (value.aces || 0))
  const inPlayLost = Math.max(
    0,
    (value.totalServes || 0) - (value.serveErrors || 0) - (value.serveWins || 0),
  )
  const outcomeSegments = [
    { value: value.aces || 0,        color: 'bg-accent',  label: 'Aces' },
    { value: wonNonAce,              color: 'bg-success', label: 'Won' },
    { value: inPlayLost,             color: 'bg-free',    label: 'In play, lost' },
    { value: value.serveErrors || 0, color: 'bg-error',   label: 'Errors' },
  ]
  const sample = sampleNote(stats)

  return (
    <div>
      <PanelLead
        label={sample ? `Serve win · ${sample}` : 'Serve win'}
        value={PCT(value.serveWinPct)}
        note={`of ${value.totalServes} serves`}
      >
        <SplitBar segments={outcomeSegments} />
      </PanelLead>

      <StatLine label="Aces" note="Untouched service winners" value={value.aces} />
      <StatLine label="Serve errors" note="Net, out, foot fault, etc." value={value.serveErrors} tone="error" />
      <StatLine
        label="Longest run"
        note="Points in a row won serving"
        value={value.longestServingRun}
        last={!value.bestSet}
      />
      {value.bestSet && (
        <StatLine
          label="Best serving set"
          note={`Set ${value.bestSet.setNum} · ${PCT(value.bestSet.serveWinPct)} won`}
          value={`${value.bestSet.wins}/${value.bestSet.serves}`}
          last
        />
      )}
    </div>
  )
}
