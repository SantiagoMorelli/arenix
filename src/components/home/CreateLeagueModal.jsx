import { useState } from 'react'
import { createLeague } from '../../services/leagueService'
import { Sheet, TextField, BigButton } from '../mixto/MixtoParts'

const VISIBILITY = [
  { id: 'public',  label: 'Public',  note: 'Anyone can find it in Explore.' },
  { id: 'private', label: 'Private', note: 'Only people with the invite link can see it.' },
]

/**
 * New league, as a Marcador bottom sheet: Bebas title, two fields with
 * kicker labels, Public / Private pills with one line on what each means,
 * and the create button.
 */
export default function CreateLeagueModal({ onClose, onCreated }) {
  const [name,       setName]       = useState('')
  const [location,   setLocation]   = useState('')
  const [visibility, setVisibility] = useState('public')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    try {
      const league = await createLeague({
        name:       name.trim(),
        location:   location.trim(),
        visibility,
        season:     String(new Date().getFullYear()),
      })
      onCreated(league)
    } catch (err) {
      setError(err.message || 'Something went wrong. Try again.')
      setSaving(false)
    }
  }

  const current = VISIBILITY.find(v => v.id === visibility)

  return (
    <Sheet open title="New league" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField
          label="League name"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Miami Beach League"
          autoFocus
          required
        />
        <TextField
          label="Location (optional)"
          value={location}
          onChange={e => setLocation(e.target.value)}
          placeholder="City, Country"
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Who can see it</span>
          <div className="flex gap-2 -my-1" role="radiogroup" aria-label="Who can see it">
            {VISIBILITY.map(v => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={visibility === v.id}
                onClick={() => setVisibility(v.id)}
                className="h-11 flex items-center bg-transparent border-0 p-0 cursor-pointer"
              >
                <span className={`h-9 px-4 inline-flex items-center rounded-full text-[14px] font-semibold transition-colors ${
                  visibility === v.id ? 'bg-accent text-on-accent' : 'bg-surface text-dim'
                }`}>
                  {v.label}
                </span>
              </button>
            ))}
          </div>
          <span className="text-[13px] text-dim">{current.note}</span>
        </div>

        {error && <div role="alert" className="text-[14px] font-semibold text-error">{error}</div>}

        <BigButton type="submit" disabled={!name.trim() || saving}>
          {saving ? 'Creating…' : 'Create league'}
        </BigButton>
      </form>
    </Sheet>
  )
}
