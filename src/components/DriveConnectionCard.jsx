import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FolderOpen } from 'lucide-react'
import { SectionLabel } from './ui-new'
import { useToast } from '../contexts/ToastContext'
import { useDriveSettings } from '../hooks/useDriveSettings'
import { getDriveConnectUrl } from '../services/driveService'

/** Super admin only: connect (or reconnect) the Google Drive that Arenix writes to. */
export default function DriveConnectionCard() {
  const { showError, showSuccess } = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  const { settings, refresh } = useDriveSettings(null)
  const [going, setGoing] = useState(false)

  // Back from Google: /settings?drive=connected|error|noscope
  useEffect(() => {
    const result = new URLSearchParams(location.search).get('drive')
    if (!result) return
    if (result === 'connected') showSuccess('Google Drive connected')
    else if (result === 'noscope') showError('Google Drive access was not granted. Try again and allow Drive access.')
    else showError('Google Drive could not be connected. Try again.')
    refresh()
    navigate(location.pathname, { replace: true })
  }, [location.search, location.pathname, navigate, refresh, showError, showSuccess])

  async function connect() {
    setGoing(true)
    try {
      window.location.assign(await getDriveConnectUrl())
    } catch (err) {
      showError(err, 'Could not start the Google connection')
      setGoing(false)
    }
  }

  const connected = !!settings?.connected
  return (
    <>
      <SectionLabel color="error">Admin: Google Drive</SectionLabel>
      <div className="bg-surface rounded-xl border border-line mb-3 p-3.5 flex items-center gap-3">
        <FolderOpen size={20} className="text-accent flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-medium text-text">{connected ? 'Connected' : 'Not connected'}</div>
          <div className="text-[10px] text-dim truncate">
            {connected ? (settings.email || 'Google account') : 'Tournament folders and match clips go to this Drive'}
          </div>
        </div>
        <button
          onClick={connect}
          disabled={going}
          className="px-3 py-2 rounded-lg bg-accent text-white text-[12px] font-bold border-0 cursor-pointer disabled:opacity-60 flex-shrink-0"
        >
          {going ? 'Opening…' : connected ? 'Reconnect' : 'Connect'}
        </button>
      </div>
    </>
  )
}
