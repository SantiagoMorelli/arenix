import { Check } from 'lucide-react'
import { useState } from 'react'
import { AppSheet } from '../ui-new'
import { MarcadorLabel } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'

const FIELD = 'w-full h-12 bg-alt rounded-[14px] px-4 text-[16px] text-text border border-transparent outline-none focus:border-accent placeholder:text-dim/60 transition-colors'

/**
 * New / edit team sheet (Marcador style): the team name, then the session's
 * players as one list to tick, with the Save button kept in view at the
 * bottom. `emptyText` replaces the line shown when there are no players.
 */
export default function TeamModal({ session, team, onSave, onClose, emptyText = 'Add players to the session first.' }) {
  const isEdit = !!team
  const [name, setName]         = useState(team?.name || '')
  const [selected, setSelected] = useState(new Set(team?.playerIds || []))
  const [saving, setSaving]     = useState(false)

  const toggle = (pid) =>
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(pid)) next.delete(pid); else next.add(pid)
      return next
    })

  const handleSave = async () => {
    if (!name.trim()) return
    setSaving(true)
    try { await onSave(name.trim(), [...selected]) }
    finally { setSaving(false) }
    onClose()
  }

  const players = session.players || []

  return (
    <AppSheet open onClose={onClose} title={isEdit ? 'Edit team' : 'New team'}>
      <label className="flex flex-col gap-1.5 mb-5">
        <MarcadorLabel className="text-dim">Team name</MarcadorLabel>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Team Sunset"
          autoFocus
          className={FIELD}
        />
      </label>

      <div className="flex items-baseline justify-between mb-1">
        <MarcadorLabel className="text-dim">Players</MarcadorLabel>
        <span className="text-[13px] font-semibold text-dim">{selected.size} picked</span>
      </div>
      {players.length === 0 ? (
        <div className="text-[15px] text-dim py-6 text-center">{emptyText}</div>
      ) : (
        <div className="flex flex-col">
          {players.map((p, i) => {
            const on = selected.has(p.id)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggle(p.id)}
                aria-pressed={on}
                className={`w-full min-h-12 flex items-center gap-3 py-1.5 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${
                  i < players.length - 1 ? 'border-b border-line' : ''
                }`}
              >
                <span className={`flex-1 min-w-0 truncate text-[16px] ${on ? 'font-bold text-accent' : 'font-semibold text-text'}`}>{p.name}</span>
                {p.isGuest && <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Guest</span>}
                <span className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${on ? 'bg-accent text-on-accent' : 'border-2 border-line'}`}>
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 px-4 pt-3 mt-3 bg-surface md:-mx-6 md:px-6">
        <BigButton onClick={handleSave} disabled={!name.trim() || saving}>
          {saving ? 'Saving…' : isEdit ? 'Save team' : 'Create team'}
        </BigButton>
      </div>
    </AppSheet>
  )
}
