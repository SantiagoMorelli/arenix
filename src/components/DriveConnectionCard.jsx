import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { GroupCard, Row } from './mixto/MixtoParts'
import { useToast } from '../contexts/ToastContext'
import { useDriveSettings } from '../hooks/useDriveSettings'
import { getDriveConnectUrl } from '../services/driveService'

/**
 * Super admin only: connect (or reconnect) the Google Drive that Arenix
 * writes to. One row named "Google Drive"; Settings puts it under its
 * Admin heading.
 */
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
    <div className="mb-3">
      <GroupCard>
        <Row
          label="Google Drive"
          sublabel={connected ? (settings.email || 'Connected') : 'Not connected · folders and clips go here'}
          trailing={
            <button
              type="button"
              onClick={connect}
              disabled={going}
              className="h-11 flex items-center bg-transparent border-0 p-0 cursor-pointer disabled:opacity-60 shrink-0"
            >
              {/* Reconnect is a quiet action; Connect is the one thing to do */}
              <span className={`h-9 px-4 inline-flex items-center rounded-full text-[14px] font-semibold ${connected ? 'bg-alt text-text' : 'bg-accent text-on-accent'}`}>
                {going ? 'Opening…' : connected ? 'Reconnect' : 'Connect'}
              </span>
            </button>
          }
        />
      </GroupCard>
    </div>
  )
}
