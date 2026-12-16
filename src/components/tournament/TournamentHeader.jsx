import { ChevronLeft } from 'lucide-react'
import { MarcadorMenu } from '../Marcador'
import StatusBadge from './StatusBadge'
import { downloadTournamentStoryExport } from '../../lib/tournamentStoryExport'
import { fetchTournamentDrive, fetchTournamentClips } from '../../services/driveService'

/** Drive data is optional: if it can't be read, export without it. */
async function driveExtras(tournamentId) {
  try {
    const [drive, clips] = await Promise.all([fetchTournamentDrive(tournamentId), fetchTournamentClips(tournamentId)])
    return { drive, clips }
  } catch {
    return null
  }
}

/**
 * The admin's ⋯ menu: text-only items in the Marcador style. Same actions as
 * before: close (or finish) the tournament, tie-break rule, Elo audit, story
 * export, Drive folders and delete.
 */
function TournamentMenu({ tournament, league, loadLeagueWithLogs, onDelete, deleting, onCloseTournament, isEloProcessed, isCompleted, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
  const fullyDone = isEloProcessed && isCompleted
  const needsRecovery = isEloProcessed && !isCompleted
  const closeLabel = closingTournament ? 'Closing…'
    : fullyDone ? 'Closed · Elo done'
    : needsRecovery ? 'Complete tournament'
    : 'Close tournament'

  const downloadEloAudit = () => {
    const blob = new Blob([tournament.elo_log], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${tournament.name.replace(/\s+/g, '_')}_Elo_Audit.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  // The export reads the point logs, which the league loads without
  const downloadStory = async () => {
    try {
      const [full, extras] = await Promise.all([
        loadLeagueWithLogs ? loadLeagueWithLogs() : league,
        driveExtras(tournament.id),
      ])
      downloadTournamentStoryExport(full, tournament.id, extras)
    } catch (err) {
      console.error('Story export failed:', err)
    }
  }

  return (
    <MarcadorMenu
      ariaLabel="Tournament menu"
      className="-mr-2"
      items={[
        { label: closeLabel, onClick: onCloseTournament, disabled: fullyDone || closingTournament },
        { label: 'Tie-break rule', onClick: onOpenTieBreak, hidden: !onOpenTieBreak },
        { label: 'Download Elo audit', onClick: downloadEloAudit, hidden: !(isEloProcessed && tournament?.elo_log) },
        { label: 'Download story export', onClick: downloadStory, hidden: !(isCompleted && league) },
        {
          label: creatingFolders ? 'Creating Drive folders…' : 'Create Drive folders',
          onClick: onCreateDriveFolders,
          disabled: creatingFolders,
          hidden: !(drive?.enabled && onCreateDriveFolders),
        },
        '-',
        { label: deleting ? 'Deleting…' : 'Delete tournament', onClick: onDelete, danger: true, disabled: deleting },
      ]}
    />
  )
}

/** "Sat 21 Nov" from a yyyy-mm-dd date, read as a local day. */
function shortDate(val) {
  if (!val) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(val))
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function TournamentHeader({ tournament, league, loadLeagueWithLogs, onBack, isAdmin, onDelete, deleting, onCloseTournament, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
  const kicker = [league?.name, shortDate(tournament.date)].filter(Boolean).join(' · ')
  return (
    <div className="screen__top px-4 pt-1 pb-3 w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8 lg:pt-4">
      {/* Nav row: back on the left, menu on the right */}
      <div className="flex items-center justify-between h-11">
        <button
          onClick={onBack}
          aria-label="Back to league"
          className="w-11 h-11 -ml-2.5 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text"
        >
          <ChevronLeft size={26} strokeWidth={2} />
        </button>
        {isAdmin && (
          <TournamentMenu
            tournament={tournament}
            league={league}
            loadLeagueWithLogs={loadLeagueWithLogs}
            onDelete={onDelete}
            deleting={deleting}
            onCloseTournament={onCloseTournament}
            isEloProcessed={tournament.elo_processed}
            isCompleted={tournament.status === 'completed'}
            closingTournament={closingTournament}
            drive={drive}
            onCreateDriveFolders={onCreateDriveFolders}
            creatingFolders={creatingFolders}
            onOpenTieBreak={onOpenTieBreak}
          />
        )}
      </div>

      {/* Marcador title: small league · date line, big scoreboard title */}
      {kicker && (
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{kicker}</div>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="m-0 font-display font-normal text-[44px] leading-none tracking-[0.01em] text-text break-words min-w-0 lg:text-[52px]">
          {tournament.name}
        </h1>
        <StatusBadge tournament={tournament} />
      </div>
    </div>
  )
}
