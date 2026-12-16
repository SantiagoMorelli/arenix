import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { AppSheet } from '../ui-new'
import { MarcadorLabel } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'

const FIELD = 'w-full h-12 bg-alt rounded-[14px] px-4 text-[16px] text-text border border-transparent outline-none focus:border-accent placeholder:text-dim/60 transition-colors'

/** Edit session sheet (Marcador style): the name and the linked league. */
export default function EditSessionModal({ session, leagues, onSave, onClose }) {
  const [name, setName]         = useState(session.name || '')
  const [leagueId, setLeagueId] = useState(session.league_id || '')
  const [saving, setSaving]     = useState(false)

  const handleSave = async () => {
    if (!name.trim()) return
    setSaving(true)
    try { await onSave({ name: name.trim(), leagueId: leagueId || null }) }
    finally { setSaving(false) }
    onClose()
  }

  return (
    <AppSheet open onClose={onClose} title="Edit session">
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <MarcadorLabel className="text-dim">Name</MarcadorLabel>
          <input value={name} onChange={e => setName(e.target.value)} autoFocus className={FIELD} />
        </label>

        {leagues.length > 0 && (
          <label className="flex flex-col gap-1.5">
            <MarcadorLabel className="text-dim">League</MarcadorLabel>
            <span className="relative">
              <select
                value={leagueId}
                onChange={e => setLeagueId(e.target.value)}
                className={`${FIELD} pr-10 appearance-none cursor-pointer`}
              >
                <option value="">No league</option>
                {leagues.map(l => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              <ChevronDown size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dim pointer-events-none" />
            </span>
            <span className="text-[13px] text-dim">A league lets you add its players to this session.</span>
          </label>
        )}

        <BigButton onClick={handleSave} disabled={!name.trim() || saving}>
          {saving ? 'Saving…' : 'Save'}
        </BigButton>
      </div>
    </AppSheet>
  )
}
