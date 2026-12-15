import { useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { SectionLabel } from '../ui-new'
import { useToast } from '../../contexts/ToastContext'
import { useDriveSettings } from '../../hooks/useDriveSettings'
import { setLeagueDriveEnabled } from '../../services/driveService'

/**
 * Super admin only: turns automatic Google Drive folders on/off for a league.
 * When on, every new tournament gets <league>/<tournament>/{clips, entrevistas, drone}
 * and scorers can upload clips from each match.
 */
export default function DriveSettingsCard({ league }) {
  const { showError, showSuccess } = useToast()
  const { settings, refresh } = useDriveSettings(league.id)
  const [saving, setSaving] = useState(false)

  const connected = !!settings?.connected
  const enabled = !!settings?.league?.enabled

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
    <>
      <SectionLabel color="accent">Google Drive</SectionLabel>
      <div className="bg-surface border border-line rounded-xl p-4 mb-4 flex items-start gap-3">
        <FolderOpen size={20} className="text-accent flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold text-text">Automatic tournament folders</div>
          <div className="text-[11px] text-dim mt-0.5 leading-snug">
            {connected
              ? `New tournaments get a folder in Drive (${league.name}/<tournament> with clips, entrevistas, drone) and scorers can upload match clips.`
              : 'Connect Google Drive in Settings first.'}
          </div>
        </div>
        <button
          onClick={toggle}
          disabled={!connected || saving}
          aria-label="Automatic tournament folders"
          className={`w-11 h-6 rounded-full relative flex-shrink-0 border-0 transition-colors ${enabled ? 'bg-accent' : 'bg-line'} ${!connected || saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>
    </>
  )
}
