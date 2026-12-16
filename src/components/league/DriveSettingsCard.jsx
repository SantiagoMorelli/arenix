import { useState } from 'react'
import { useToast } from '../../contexts/ToastContext'
import { useDriveSettings } from '../../hooks/useDriveSettings'
import { setLeagueDriveEnabled } from '../../services/driveService'

/**
 * Super admin only: turns automatic Google Drive folders on/off for a league.
 * When on, every new tournament gets <league>/<tournament>/{clips, entrevistas, drone}
 * and scorers can upload clips from each match.
 *
 * Marcador: renders one words-only row with a switch, meant to sit inside a
 * settings card (SettingsTab puts it under "Tournaments").
 */
export default function DriveSettingsCard({ league }) {
  const { showError, showSuccess } = useToast()
  const { settings, refresh } = useDriveSettings(league.id)
  const [saving, setSaving] = useState(false)

  const connected = !!settings?.connected
  const enabled = !!settings?.league?.enabled
  const locked = !connected || saving

  async function toggle() {
    setSaving(true)
    try {
      await setLeagueDriveEnabled(league.id, !enabled)
      await refresh()
      showSuccess(!enabled ? 'Drive folders turned on' : 'Drive folders turned off')
    } catch (err) {
      showError(err, 'Could not change Drive settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="w-full flex items-center gap-3 px-4 py-3 min-h-[52px]">
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] font-semibold leading-snug text-text">Google Drive folders</span>
        <span className="block text-[14px] text-dim leading-snug mt-0.5">
          {connected
            ? 'Each new tournament gets a Drive folder (clips, entrevistas, drone) and scorers can upload match clips.'
            : 'Connect Google Drive in Settings first.'}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Google Drive folders"
        onClick={toggle}
        disabled={locked}
        className={`relative w-[51px] h-[31px] rounded-full border-0 shrink-0 transition-colors ${enabled ? 'bg-accent' : 'bg-alt'} ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className={`absolute top-[2px] w-[27px] h-[27px] rounded-full bg-white shadow-sm transition-[left] ${enabled ? 'left-[22px]' : 'left-[2px]'}`} />
      </button>
    </div>
  )
}
