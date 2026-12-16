import { clipTypesFor } from '../../lib/clipTypes'

/** One tag pill (Marcador pills: orange when picked). */
export function TagChip({ on, onClick, children, off = 'bg-surface text-dim' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`h-9 px-4 rounded-full text-[14px] font-semibold border-0 cursor-pointer transition-colors ${
        on ? 'bg-accent text-on-accent' : off
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Optional tags for a clip: one type and any of the players.
 *   scope:   'match' | 'tournament' (which types to offer)
 *   players: [{ id, name }] to offer as pills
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

  const label = 'block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-2'
  return (
    <div className="flex flex-col gap-3">
      {clipTypesFor(scope).map(group => (
        <div key={group.id}>
          <span className={label}>{group.label}</span>
          <div className="flex flex-wrap gap-2">
            {group.types.map(t => (
              <TagChip key={t.id} on={value.clipType === t.id} onClick={() => setType(t.id)}>{t.label}</TagChip>
            ))}
          </div>
        </div>
      ))}
      {players.length > 0 && (
        <div>
          <span className={label}>Players</span>
          <div className="flex flex-wrap gap-2">
            {players.map(p => (
              <TagChip key={p.id} on={selected.has(p.id)} onClick={() => togglePlayer(p.id)}>{p.name}</TagChip>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
