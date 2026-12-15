import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FolderOpen } from 'lucide-react'
import { GroupLabel, GroupCard, Row } from './mixto/MixtoParts'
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
    <div className="mb-6">
      <GroupLabel>Admin · Google Drive</GroupLabel>
      <GroupCard>
        <Row
          icon={<FolderOpen size={20} />}
          tone="accent"
          label={connected ? 'Connected' : 'Not connected'}
          sublabel={connected ? (settings.email || 'Google account') : 'Tournament folders and match clips go here'}
          trailing={
            <button
              type="button"
              onClick={connect}
              disabled={going}
              className="h-9 px-4 rounded-full bg-accent text-white text-[14px] font-semibold border-0 cursor-pointer disabled:opacity-60 shrink-0"
            >
              {going ? 'Opening…' : connected ? 'Reconnect' : 'Connect'}
            </button>
          }
        />
      </GroupCard>
    </div>
  )
}
