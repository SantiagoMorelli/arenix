import { useState } from 'react'
import { BigButton } from '../mixto/MixtoParts'
import { MarcadorLabel } from '../Marcador'
import { getAllMatches } from '../../lib/tournament'
import { teamText } from '../../lib/teamDisplay'
import { findRecoverableMatches, recoveryMerge, missingPoints } from '../../lib/handoffLog'
import { loadSaved, SAVE_KEY } from '../../hooks/useLiveGame'
import { clearHandoff } from '../../hooks/useMatchLogBackup'
import { fetchMatchLog, recoverMatchLog } from '../../services/tournamentService'
import { useToast } from '../../contexts/ToastContext'

/**
 * UnsavedPointsCard — shown to scorers and admins on the phone that still
 * holds points of a finished match: typically the phone that handed the match
 * off by QR and died before its points reached the server. One tap adds those
 * points to the finished match, in front of the ones the other phone saved.
 */
export default function UnsavedPointsCard({ tournament, players = [], onRecovered }) {
  const { showError, showSuccess } = useToast()
  const [snapshot, setSnapshot] = useState(() => loadSaved())
  const [busyId, setBusyId] = useState(null)

  const matches = tournament ? getAllMatches(tournament) : []
  const found = findRecoverableMatches(snapshot, matches)
  if (!found.length) return null

  const teams = tournament.teams || []
  const label = (id) => teamText(teams, id, players)

  const handleAdd = async (match) => {
    setBusyId(match.id)
    try {
      // Merge against a fresh read, not the list on screen.
      const serverLog = await fetchMatchLog(match.id)
      const missing = missingPoints(snapshot.log, serverLog)
      if (missing.length) {
        await recoverMatchLog(match.id, recoveryMerge(snapshot.log, serverLog || []))
      }
      // The saved game only held this finished match: nothing left to resume.
      try { localStorage.removeItem(SAVE_KEY) } catch { /* ignored */ }
      clearHandoff()
      setSnapshot(null)
      showSuccess(missing.length
        ? `Added ${missing.length} point${missing.length === 1 ? '' : 's'} to the match`
        : 'Those points were already in the match')
      onRecovered?.()
    } catch (err) {
      showError(err, 'Could not add the points. Try again with a connection.')
    } finally {
      setBusyId(null)
    }
  }

  const plural = n => `${n} point${n === 1 ? '' : 's'}`

  return (
    <div className="mx-4 mb-6 bg-surface rounded-[18px] px-4 pt-3.5 pb-4 flex flex-col">
      <MarcadorLabel className="text-accent">Saved on this phone</MarcadorLabel>
      {found.map(({ match, missing }, i) => (
        <div key={match.id} className={`flex flex-col gap-1 ${i > 0 ? 'mt-4 pt-4 border-t border-line' : 'mt-1'}`}>
          <span className="font-display text-[28px] leading-none text-text">{plural(missing.length)} not in the match</span>
          <span className="text-[15px] font-semibold text-text truncate">
            {label(match.team1)} vs {label(match.team2)}
            {found.length > 1 && match.label ? <span className="text-dim font-medium"> · {match.label}</span> : null}
          </span>
          <span className="text-[14px] text-dim mb-2">
            They go before the points the other phone saved.
          </span>
          <BigButton onClick={() => handleAdd(match)} disabled={busyId !== null}>
            {busyId === match.id ? 'Adding…' : `Add ${plural(missing.length)}`}
          </BigButton>
        </div>
      ))}
    </div>
  )
}
