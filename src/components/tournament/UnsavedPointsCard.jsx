import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import { BigButton } from '../mixto/MixtoParts'
import { getAllMatches, teamName } from '../../lib/tournament'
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
  const label = (id) => {
    const t = teams.find(x => x.id === id)
    const names = (t?.players || [])
      .map(pid => players.find(p => p.id === pid))
      .filter(Boolean)
      .map(p => p.displayName || p.nickname || p.name)
    return names.length ? names.join(' & ') : teamName(teams, id)
  }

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

  return (
    <div className="mx-4 mb-4 bg-surface rounded-[18px] px-4 py-4">
      <div className="flex items-center gap-2 text-[17px] font-semibold text-text leading-snug">
        <Smartphone size={18} className="text-accent" /> Points saved on this phone
      </div>
      {found.map(({ match, missing }) => (
        <div key={match.id} className="mt-2">
          <div className="text-[13px] text-dim mb-3">
            This phone has {missing.length} point{missing.length === 1 ? '' : 's'} from{' '}
            {label(match.team1)} vs {label(match.team2)}
            {found.length > 1 && match.label ? ` (${match.label})` : ''} that the finished match doesn’t have.
            Adding them puts them before the points the other phone saved.
          </div>
          <BigButton onClick={() => handleAdd(match)} disabled={busyId !== null}>
            {busyId === match.id ? 'Adding…' : `Add ${missing.length} point${missing.length === 1 ? '' : 's'} to the match`}
          </BigButton>
        </div>
      ))}
    </div>
  )
}
