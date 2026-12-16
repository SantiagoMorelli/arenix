import { clipTypesFor } from '../../lib/clipTypes'

function Chip({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`h-8 px-3 rounded-full text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
        on ? 'bg-accent text-white' : 'bg-surface text-text'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Optional tags for a clip: one type and any of the players.
 *   scope:   'match' | 'tournament' (which types to offer)
 *   players: [{ id, name }] to offer as chips
 *   value:   { clipType, players: [ids] }
 *   onChange(value)
 */
export default function ClipTagPicker({ scope, players = [], value, onChange }) {
  const selected = new Set(value.players || [])
  const setType = (id) => onChange({ ...value, clipType: value.clipType === id ? null : id })
  const togglePlayer = (id) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id); else next.add(id)
    onChange({ ...value, players: [...next] })
  }

  return (
    <div className="flex flex-col gap-2.5">
      {clipTypesFor(scope).map(group => (
        <div key={group.id}>
          <div className="text-[12px] font-bold text-dim mb-1.5">{group.label}</div>
          <div className="flex flex-wrap gap-1.5">
            {group.types.map(t => (
              <Chip key={t.id} on={value.clipType === t.id} onClick={() => setType(t.id)}>{t.label}</Chip>
            ))}
          </div>
        </div>
      ))}
      {players.length > 0 && (
        <div>
          <div className="text-[12px] font-bold text-dim mb-1.5">Players</div>
          <div className="flex flex-wrap gap-1.5">
            {players.map(p => (
              <Chip key={p.id} on={selected.has(p.id)} onClick={() => togglePlayer(p.id)}>{p.name}</Chip>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
