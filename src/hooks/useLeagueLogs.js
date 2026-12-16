/**
 * useLeagueWithLogs / useTournamentWithLogs — the point-by-point logs of a
 * league loaded by useLeague, fetched only by the screens that read them.
 *
 *   const { league: full, logsReady, loadLogs } = useLeagueWithLogs(league, { enabled })
 *   const { tournament: full, logsReady } = useTournamentWithLogs(tournament, { enabled })
 *
 * `full` is a copy of the league / tournament with every match's `log` filled
 * in (null while loading or when disabled). tournamentIds limits the fetch to
 * those tournaments. loadLogs() resolves to the full league, for actions such
 * as the story export that have to wait for it.
 *
 * When the league is refetched (a save, coming back to the app) the previous
 * full copy keeps showing until the new logs arrive, so stats don't flash.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  loadLeagueLogs, peekLeagueLogs, loadTournamentLogs, peekTournamentLogs,
} from '../services/leagueService'

const idsOf = key => (key === '*' ? null : key.split(','))
const leaguePeek = (league, key) => peekLeagueLogs(league, idsOf(key))
const leagueLoad = (league, key) => loadLeagueLogs(league, idsOf(key))
const tournamentPeek = t => peekTournamentLogs(t)
const tournamentLoad = t => loadTournamentLogs(t)

function useWithLogs(subject, enabled, key, peek, load) {
  const active = !!subject && !!enabled
  const cached = useMemo(() => (active ? peek(subject, key) : null), [active, subject, key, peek])

  // { subject, key, value } of the last finished load
  const [loaded, setLoaded] = useState(null)
  const [wasActive, setWasActive] = useState(active)
  if (wasActive !== active) {
    setWasActive(active)
    if (!active) setLoaded(null)
  }

  useEffect(() => {
    if (!active || cached) return undefined
    let cancelled = false
    load(subject, key).then(
      value => { if (!cancelled) setLoaded({ subject, key, value }) },
      err => { console.error('Could not load the point logs:', err) },
    )
    return () => { cancelled = true }
  }, [active, cached, subject, key, load])

  let value = null
  if (active) {
    if (cached) value = cached
    // Same league / tournament (possibly the copy before a refetch)
    else if (loaded && loaded.key === key && loaded.subject?.id === subject.id) value = loaded.value
  }

  const loadLogs = useCallback(
    () => (subject ? load(subject, key) : Promise.resolve(null)),
    [subject, key, load],
  )

  return { value, logsReady: !!value, loadLogs }
}

export function useLeagueWithLogs(league, { enabled = true, tournamentIds = null } = {}) {
  const key = tournamentIds ? [...tournamentIds].sort().join(',') : '*'
  const { value, logsReady, loadLogs } = useWithLogs(league, enabled, key, leaguePeek, leagueLoad)
  return { league: value, logsReady, loadLogs }
}

export function useTournamentWithLogs(tournament, { enabled = true } = {}) {
  const { value, logsReady, loadLogs } = useWithLogs(tournament, enabled, '', tournamentPeek, tournamentLoad)
  return { tournament: value, logsReady, loadLogs }
}
