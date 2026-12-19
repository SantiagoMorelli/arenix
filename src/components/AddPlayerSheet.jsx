import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { AppSheet } from './ui-new'

const GENDERS = [{ k: 'F', l: 'Female' }, { k: 'M', l: 'Male' }, { k: 'X', l: 'Other' }]
const LEVELS  = ['Beginner', 'Intermediate', 'Advanced']

/**
 * Plain bottom sheet (kept for older imports). Marcador look: surface sheet,
 * handle bar, optional Bebas title with a round close button.
 */
export function Sheet({ open, onClose, title, children }) {
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-end md:items-center md:justify-center md:p-6">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-[151] w-full bg-surface rounded-t-[24px] px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] max-h-[88dvh] overflow-y-auto shadow-2xl md:max-w-[520px] md:rounded-[24px] md:px-6 md:pt-6 md:pb-6 md:max-h-[85dvh]">
        <div className="w-9 h-1 bg-line rounded-full mx-auto mb-3 md:hidden" />
        {title && (
          <div className="flex items-center gap-2 mb-4">
            <h2 className="m-0 flex-1 min-w-0 font-display font-normal text-[30px] leading-none text-text pt-1">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-alt flex items-center justify-center text-dim cursor-pointer border-0 flex-shrink-0"
            >
              <X size={18} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Kicker label above a field. */
function FieldLabel({ children }) {
  return <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">{children}</div>
}

/** One row of pills, the picked one orange. */
function PillChoice({ options, value, onPick }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => onPick(o.value)}
          className={`h-10 px-4 rounded-full border-0 text-[15px] font-semibold cursor-pointer transition-colors ${
            value === o.value ? 'bg-accent text-on-accent' : 'bg-bg text-dim'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Add a guest player to the league: name, then gender and level as pills.
 * Used from the Players tab and from the new-tournament wizard. Enter on the
 * name adds the player. If onAdd fails (returns false or throws) the sheet
 * stays open with what was typed; the caller shows the error.
 * initialName fills the name box when the sheet mounts (the wizard remounts it
 * with a new key each time it opens).
 */
export default function AddPlayerSheet({ open, onClose, onAdd, initialName = '' }) {
  const [name,   setName]   = useState(initialName)
  const [gender, setGender] = useState('')
  const [level,  setLevel]  = useState('beginner')
  const [saving, setSaving] = useState(false)

  function reset() { setName(''); setGender(''); setLevel('beginner') }
  function close() { reset(); onClose() }

  async function handleSave() {
    if (!name.trim()) return
    setSaving(true)
    try {
      const ok = await onAdd({ name: name.trim(), level, sex: gender || null })
      if (ok === false) return
      reset()
      onClose()
    } catch {
      // Keep the sheet open so nothing typed is lost; the caller showed why.
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppSheet open={open} onClose={close} title="Add player">
      <div className="flex flex-col gap-4 mb-6">
        <label className="block">
          <FieldLabel>Full name</FieldLabel>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !saving) handleSave() }}
            enterKeyHint="done"
            placeholder="e.g. Carlos Mendez"
            autoFocus
            className="w-full h-12 bg-bg rounded-[14px] px-4 text-[16px] text-text outline-none border border-transparent focus:border-accent placeholder:text-dim/60"
          />
        </label>
        <div>
          <FieldLabel>Gender · optional</FieldLabel>
          <PillChoice
            options={GENDERS.map(g => ({ value: g.k, label: g.l }))}
            value={gender}
            onPick={k => setGender(gender === k ? '' : k)}
          />
        </div>
        <div>
          <FieldLabel>Level</FieldLabel>
          <PillChoice
            options={LEVELS.map(lv => ({ value: lv.toLowerCase(), label: lv }))}
            value={level}
            onPick={setLevel}
          />
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={close}
          className="flex-1 h-12 rounded-[14px] bg-alt text-text text-[16px] font-bold cursor-pointer border-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !name.trim()}
          className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold cursor-pointer border-0 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Add player'}
        </button>
      </div>
    </AppSheet>
  )
}
