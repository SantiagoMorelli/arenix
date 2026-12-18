import ScreenHeader from '../ScreenHeader'
import AccountMenu from '../AccountMenu'
import StatusBadge from './StatusBadge'
import { downloadTournamentStoryExport } from '../../lib/tournamentStoryExport'
import { fetchTournamentDrive, fetchTournamentClips } from '../../services/driveService'
import { useTeamNumbers } from '../../contexts/TeamNumbersContext'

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
 * The admin's items in the header's ⋯ menu: close (or finish) the
 * tournament, tie-break rule, Download (Elo audit, story export), Drive folders, and
 * delete (returned apart, it goes last in red).
 */
function adminItems({ tournament, league, loadLeagueWithLogs, onDelete, deleting, onCloseTournament, isEloProcessed, isCompleted, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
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

  return {
    items: [
        { label: closeLabel, onClick: onCloseTournament, disabled: fullyDone || closingTournament },
        { label: 'Tie-break rule', onClick: onOpenTieBreak, hidden: !onOpenTieBreak },
        {
          label: 'Download',
          children: [
            { label: 'Elo audit', onClick: downloadEloAudit, hidden: !(isEloProcessed && tournament?.elo_log) },
            { label: 'Story export', onClick: downloadStory, hidden: !(isCompleted && league) },
          ],
        },
        {
          label: creatingFolders ? 'Creating Drive folders…' : 'Create Drive folders',
          onClick: onCreateDriveFolders,
          disabled: creatingFolders,
          hidden: !(drive?.enabled && onCreateDriveFolders),
        },
    ],
    dangerItems: [
      { label: deleting ? 'Deleting…' : 'Delete tournament', onClick: onDelete, danger: true, disabled: deleting },
    ],
  }
}

/** "Sat 21 Nov" from a yyyy-mm-dd date, read as a local day. */
function shortDate(val) {
  if (!val) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(val))
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function TournamentHeader({ tournament, league, loadLeagueWithLogs, onBack, isGuest = false, onLogin, isAdmin, onDelete, deleting, onCloseTournament, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
  const kicker = [league?.name, shortDate(tournament.date)].filter(Boolean).join(' · ')
  const admin = isAdmin
    ? adminItems({
        tournament, league, loadLeagueWithLogs, onDelete, deleting, onCloseTournament,
        isEloProcessed: tournament.elo_processed,
        isCompleted: tournament.status === 'completed',
        closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak,
      })
    : { items: [], dangerItems: [] }
  // The signed-in user's own view option: saved on this phone only.
  const teamNumbers = useTeamNumbers()
  const viewItems = [{
    label: teamNumbers.show ? 'Hide team numbers' : 'Show team numbers',
    onClick: teamNumbers.toggle,
  }]
  // Same as the league header: guests get Log in instead of the ⋯ menu (and
  // nothing on laptops, where the side navigation already has it).
  const action = isGuest
    ? (onLogin ? (
        <button
          type="button"
          onClick={onLogin}
          className="px-4 h-10 rounded-full bg-accent text-on-accent text-[14px] font-semibold border-0 cursor-pointer"
        >
          Log in
        </button>
      ) : null)
    : (
        <AccountMenu
          ariaLabel="Tournament menu"
          account={false}
          items={[...viewItems, ...admin.items]}
          dangerItems={admin.dangerItems}
        />
      )
  return (
    <ScreenHeader
      onBack={onBack}
      backLabel="Back to league"
      league={league}
      kicker={kicker}
      title={tournament.name}
      aside={<StatusBadge tournament={tournament} />}
      action={action}
    />
  )
}
