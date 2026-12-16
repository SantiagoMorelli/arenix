import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import TeamName from '../TeamName'

const MODES = [
  { id: 'id',   label: 'Default' },
  { id: 'seed', label: 'Seed' },
  { id: 'draw', label: 'Draw' },
]

/**
 * Last rule for an exact tie (after Pts, head to head, +/-, PF and wins):
 * Default, Seed or Draw, and with Seed or Draw a number per team.
 *   accent:      'accent' | 'free' (colour of the picked pill)
 *   defaultOpen: start expanded
 *   bare:        only the content, no card or expand row (inside a sheet
 *                that already says "Tie-break rule")
 */
export default function TieBreakerControls({ teams = [], players = [], value, onChange, accent = 'accent', defaultOpen = false, bare = false }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const { tieBreakerMode = 'id' } = value

  const onClass = accent === 'free' ? 'bg-free text-on-free' : 'bg-accent text-on-accent'
  const modeLabel = MODES.find(m => m.id === tieBreakerMode)?.label || 'Default'

  const handleModeChange = (mode) => {
    onChange({ ...value, tieBreakerMode: mode })
  }

  const handleMapChange = (teamId, valStr, mapName) => {
    const num = parseInt(valStr, 10)
    const newMap = { ...value[mapName] }
    if (isNaN(num)) {
      delete newMap[teamId]
    } else {
      newMap[teamId] = num
    }
    onChange({ ...value, [mapName]: newMap })
  }

  const content = (
    <div className="flex flex-col gap-3">
      <div className="text-[14px] text-dim">
        Settles an exact tie once Pts, head to head, +/-, PF and wins are all equal.
      </div>

      <div className="flex gap-2">
        {MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleModeChange(id)}
            aria-pressed={tieBreakerMode === id}
            className={`h-9 px-4 rounded-full border-0 text-[14px] font-semibold cursor-pointer transition-colors ${
              tieBreakerMode === id ? onClass : 'bg-alt text-dim'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(tieBreakerMode === 'seed' || tieBreakerMode === 'draw') && (
        <div>
          <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1">
            {tieBreakerMode === 'seed' ? 'Seed' : 'Draw'} number per team · lower wins
          </span>
          {teams.map((team, i) => {
            const mapName = tieBreakerMode === 'seed' ? 'seedMap' : 'drawMap'
            const currentVal = value[mapName]?.[team.id] ?? ''
            return (
              <div key={team.id} className={`flex items-center justify-between gap-3 min-h-14 ${i < teams.length - 1 ? 'border-b border-line' : ''}`}>
                <TeamName
                  team={team}
                  players={players}
                  className="flex-1"
                  titleClassName="text-[16px] font-semibold text-text"
                />
                <input
                  type="number"
                  min="1"
                  value={currentVal}
                  onChange={(e) => handleMapChange(team.id, e.target.value, mapName)}
                  placeholder="–"
                  aria-label={`${tieBreakerMode} number`}
                  className="w-16 h-11 bg-alt border-2 border-transparent rounded-[12px] px-2 font-display text-[24px] leading-none text-center text-text focus:outline-none focus:border-accent"
                />
              </div>
            )
          })}
        </div>
      )}

      <div className="text-[13px] text-dim">Changes save on their own.</div>
    </div>
  )

  if (bare) return content

  return (
    <div className="mb-4 bg-surface rounded-[18px] px-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70"
      >
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Tie-break rule</span>
          <span className="text-[16px] font-semibold text-text">{modeLabel}</span>
        </span>
        <ChevronDown size={18} className={`text-dim shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && <div className="pb-4">{content}</div>}
    </div>
  )
}
