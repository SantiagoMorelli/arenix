import { useCallback, useEffect, useState } from 'react'
import { getDriveSettings } from '../services/driveService'

/**
 * Drive status for a league: { connected, email?, league: { enabled, canUpload, canManage } }.
 * null while loading, for guests, or if the Drive functions are unavailable;
 * callers treat null as "Drive off" so nothing breaks without it.
 */
export function useDriveSettings(leagueId, { skip = false } = {}) {
  const [settings, setSettings] = useState(null)

  const refresh = useCallback(() => {
    if (skip) return Promise.resolve(null)
    return getDriveSettings(leagueId)
      .then(s => { setSettings(s); return s })
      .catch(() => { setSettings(null); return null })
  }, [leagueId, skip])

  useEffect(() => { refresh() }, [refresh])

  return { settings, refresh }
}
