import { PanelLead, PanelGroup, StatLine } from '../ProfileParts'
import { sampleNote } from '../profileUtils'

const PCT = (n) => `${Math.round((n || 0) * 100)}%`

const SHOT_LABEL = { ace: 'Aces', spike: 'Spikes', block: 'Blocks', tip: 'Tips' }

const ERROR_LABEL = {
  spike: 'Spike', tip: 'Tip', serve: 'Serve', other: 'Other', untyped: 'Unspecified',
}

// Attacking shots that have a matching error bucket → show kills vs mistakes.
const ATTACK_SHOTS = new Set(['spike', 'tip'])

/**
 * Strengths: your top shot in big type, one row per shot (points, share and,
 * for attacks, kills vs mistakes), then where the errors come from.
 * Renders rows for a Marcador list card (px-4 is on the card).
 */
export default function StrengthsPanel({ stats }) {
  if (!stats || (stats.sampleSize || 0) < 3) return null
  const value = stats.value || {}
  if (value.totalScoring === 0 && value.totalErrors === 0) {
    return <div className="text-center text-[14px] text-dim py-6">No scoring data yet.</div>
  }

  const total = value.totalScoring || 1
  const shots = ['ace', 'spike', 'block', 'tip'].map(k => ({
    key: k,
    count: value.byType?.[k] || 0,
    errors: (value.errorsByType || {})[k] || 0,
    share: (value.byType?.[k] || 0) / total,
  }))

  const errorEntries = Object.entries(value.errorsByType || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
  const sample = sampleNote(stats)

  const shotNote = (s) => {
    const attempts = s.count + s.errors
    if (ATTACK_SHOTS.has(s.key) && attempts > 0) {
      return `${PCT(s.share)} of points · ${s.errors} mistakes · ${PCT(s.count / attempts)} kill rate`
    }
    return `${PCT(s.share)} of your points`
  }

  return (
    <div>
      {value.topShot && (
        <PanelLead
          label={sample ? `Top shot · ${sample}` : 'Top shot'}
          value={SHOT_LABEL[value.topShot] || value.topShot}
          note={`${PCT(value.topShotShare)} of your points`}
        />
      )}

      <PanelGroup aside={`${value.totalScoring || 0} points`}>Points by shot</PanelGroup>
      {shots.map((s, i) => (
        <StatLine
          key={s.key}
          label={SHOT_LABEL[s.key]}
          note={shotNote(s)}
          value={s.count}
          last={i === shots.length - 1 && errorEntries.length === 0}
        />
      ))}

      {errorEntries.length > 0 && (
        <>
          <PanelGroup aside={`${value.totalErrors} errors`}>Where errors come from</PanelGroup>
          {errorEntries.map(([k, v], i) => (
            <StatLine
              key={k}
              label={ERROR_LABEL[k] || k}
              note={`${PCT(v / (value.totalErrors || 1))} of your errors`}
              value={v}
              tone="error"
              last={i === errorEntries.length - 1}
            />
          ))}
        </>
      )}
    </div>
  )
}
