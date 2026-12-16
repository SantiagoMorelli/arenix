import { useState } from 'react'
import { ChevronLeft, MoreHorizontal, Lock, FileText, Clapperboard, FolderPlus, Trash2, Scale } from 'lucide-react'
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

function TournamentMenu({ tournament, league, onDelete, deleting, onCloseTournament, isEloProcessed, isCompleted, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
  const [open, setOpen] = useState(false)
  const fullyDone = isEloProcessed && isCompleted
  const needsRecovery = isEloProcessed && !isCompleted
  const closeLabel = closingTournament ? 'Closing…'
    : fullyDone ? 'Elo Processed'
    : needsRecovery ? 'Complete tournament'
    : 'Close tournament'
  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Tournament menu"
        className="w-10 h-10 -mr-2 flex items-center justify-center rounded-xl text-text cursor-pointer bg-transparent border-0"
      >
        <MoreHorizontal size={22} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-10 z-50 bg-surface rounded-xl shadow-lg overflow-hidden min-w-[220px]">
            <button
              onClick={() => { setOpen(false); onCloseTournament() }}
              disabled={fullyDone || closingTournament}
              className={`w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3 ${
                fullyDone ? 'text-dim opacity-50 cursor-not-allowed' : 'text-accent'
              }`}
            >
              <Lock size={17} /> {closeLabel}
            </button>
            
            {onOpenTieBreak && (
              <button
                onClick={() => { setOpen(false); onOpenTieBreak() }}
                className="w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3 text-text"
              >
                <Scale size={17} /> Tie-break rule
              </button>
            )}

            {isEloProcessed && tournament?.elo_log && (
              <button
                onClick={() => {
                  setOpen(false)
                  const blob = new Blob([tournament.elo_log], { type: 'text/markdown' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `${tournament.name.replace(/\s+/g, '_')}_Elo_Audit.md`
                  a.click()
                  URL.revokeObjectURL(url)
                }}
                className="w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3 text-text"
              >
                <FileText size={17} /> Download Elo Audit
              </button>
            )}
            {isCompleted && league && (
              <button
                onClick={async () => {
                  setOpen(false)
                  try {
                    downloadTournamentStoryExport(league, tournament.id, await driveExtras(tournament.id))
                  } catch (err) {
                    console.error('Story export failed:', err)
                  }
                }}
                className="w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3 text-text"
              >
                <Clapperboard size={17} /> Download Story Export
              </button>
            )}
            {drive?.enabled && onCreateDriveFolders && (
              <button
                onClick={() => { setOpen(false); onCreateDriveFolders() }}
                disabled={creatingFolders}
                className="w-full px-4 py-3 text-left text-[15px] font-medium hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3 text-text"
              >
                <FolderPlus size={17} /> {creatingFolders ? 'Creating folders…' : 'Create Drive folders'}
              </button>
            )}
            <div className="h-px bg-line w-full" />
            <button
              onClick={() => { setOpen(false); onDelete() }}
              disabled={deleting}
              className="w-full px-4 py-3 text-left text-[15px] font-medium text-error hover:bg-alt cursor-pointer border-0 bg-transparent flex items-center gap-3"
            >
              <Trash2 size={17} /> {deleting ? 'Deleting…' : 'Delete tournament'}
            </button>
          </div>
        </>
      )}
    </div>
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

export default function TournamentHeader({ tournament, league, onBack, isAdmin, onDelete, deleting, onCloseTournament, closingTournament, drive, onCreateDriveFolders, creatingFolders, onOpenTieBreak }) {
  const kicker = [league?.name, shortDate(tournament.date)].filter(Boolean).join(' · ')
  return (
    <div className="screen__top px-4 pt-1 pb-3 w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8 lg:pt-4">
      {/* Nav row: back on the left, menu on the right */}
      <div className="flex items-center justify-between h-11">
        <button
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text"
        >
          <ChevronLeft size={26} strokeWidth={2} />
        </button>
        {isAdmin && (
          <TournamentMenu
            tournament={tournament}
            league={league}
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
        <div className="text-[12px] font-semibold tracking-[0.1em] uppercase text-dim truncate">{kicker}</div>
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
