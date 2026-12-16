import SplitBar from '../../stats/SplitBar'
import { PanelLead, StatLine } from '../ProfileParts'
import { sampleNote } from '../profileUtils'

const PCT = (n) => `${Math.round((n || 0) * 100)}%`

/**
 * Pressure: share of big points won (big number + won/lost bar), then the
 * receive rate, points while trailing, mistakes under pressure and the
 * deciding-set record, one row each.
 * Renders rows for a Marcador list card (px-4 is on the card).
 */
export default function PressurePanel({ stats }) {
  if (!stats || (stats.sampleSize || 0) < 3) return null
  const value = stats.value || {}
  if (value.clutchPlayed === 0) {
    return <div className="text-center text-[14px] text-dim py-6">Not enough close-game data yet.</div>
  }
  const sample = sampleNote(stats)

  return (
    <div>
      <PanelLead
        label={sample ? `Big points won · ${sample}` : 'Big points won'}
        value={PCT(value.clutchWinPct)}
        note={`${value.clutchWon || 0} of ${value.clutchPlayed} · end of tight sets and deciders`}
      >
        <SplitBar
          legend={false}
          segments={[
            { value: value.clutchWon || 0,  color: 'bg-success', label: 'Won' },
            { value: value.clutchLost || 0, color: 'bg-error',   label: 'Lost' },
          ]}
        />
      </PanelLead>

      <StatLine
        label="Won on receive"
        note={`${value.receivesWon} of ${value.receives} rallies · wins the serve back`}
        value={PCT(value.sideOutPct)}
      />
      <StatLine
        label="Points while trailing"
        note="Scored when your team was down 2+"
        value={value.comebackPoints}
      />
      <StatLine
        label="Mistakes under pressure"
        note="Errors while the score was within 2"
        value={value.clutchErrors}
        tone="error"
      />
      <StatLine
        label="Late-game mistakes"
        note="Errors once a set reached 15+"
        value={value.fatigueErrors}
      />
      <StatLine
        label="Deciding sets"
        note={`${PCT(value.decidingSetWinPct)} won when a match goes the distance`}
        value={`${value.decidingSetWins}–${value.decidingSetLosses}`}
        last
      />
    </div>
  )
}
