import { useState } from 'react'
import { X } from 'lucide-react'
import { createLeague } from '../../services/leagueService'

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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm md:items-center md:p-6">
      <div className="w-full max-w-[440px] bg-surface rounded-t-[24px] p-6 pb-8 md:rounded-[24px] md:pb-6 md:shadow-[0_12px_48px_rgba(0,0,0,0.35)] flex flex-col gap-5">

        <div className="flex items-center justify-between">
          <h2 className="m-0 text-[22px] font-bold tracking-tight text-text">New league</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-alt text-dim active:opacity-70 transition-opacity"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] font-medium text-dim">
              League name <span className="text-error">*</span>
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Miami Beach League"
              autoFocus
              className="w-full bg-bg border border-transparent rounded-xl px-4 py-3 text-[16px] text-text placeholder:text-dim focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] font-medium text-dim">
              Location <span className="font-normal">(optional)</span>
            </label>
            <input
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="City, Country"
              className="w-full bg-bg border border-transparent rounded-xl px-4 py-3 text-[16px] text-text placeholder:text-dim focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] font-medium text-dim">Visibility</label>
            <div className="flex gap-2">
              {['public', 'private'].map(v => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisibility(v)}
                  className={`flex-1 h-11 rounded-[12px] text-[15px] font-semibold border transition-colors capitalize ${
                    visibility === v
                      ? 'bg-accent text-white border-accent'
                      : 'bg-bg text-dim border-line'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="text-[12px] text-error bg-error/10 rounded-xl px-3 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!name.trim() || saving}
            className="w-full h-12 rounded-[14px] bg-accent text-white font-semibold text-[16px] border-0 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Creating…' : 'Create league'}
          </button>
        </form>
      </div>
    </div>
  )
}
