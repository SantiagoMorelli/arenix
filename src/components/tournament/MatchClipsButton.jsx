import { useState } from 'react'
import { Video } from 'lucide-react'
import ClipsSheet from './ClipsSheet'

/**
 * Clips of a match: a button that opens a sheet to see and upload clips
 * and post-match interviews.
 * Renders nothing unless Drive folders are on for the league and the person
 * is a league admin or one of its camera operators (drive.canUpload).
 * Everyone else doesn't see clips at all.
 *   drive: league part of useDriveSettings ({ enabled, canUpload })
 *   variant: 'icon' (header) | 'button' (full width)
 *   players: [{ id, name }] of the match, offered as tags
 *   tournament, leaguePlayers: for the "What to film" counters
 */
export default function MatchClipsButton({ match, drive, variant = 'button', title = 'Clips & interviews', players = [], tournament = null, leaguePlayers = [] }) {
  const [open, setOpen] = useState(false)
  if (!match?.id || !drive?.enabled || !drive.canUpload) return null
  return (
    <>
      {variant === 'icon' ? (
        <button
          onClick={() => setOpen(true)}
          aria-label="Clips and interviews"
          className="w-10 h-10 flex items-center justify-center rounded-full text-text cursor-pointer bg-transparent border-0 flex-shrink-0"
        >
          <Video size={21} />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-full h-12 rounded-[14px] bg-surface text-text font-semibold text-[16px] flex items-center justify-center gap-2 border-0 cursor-pointer hover:bg-alt transition-colors"
        >
          <Video size={18} /> Clips
        </button>
      )}
      <ClipsSheet
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        target={{ match: match.id }}
        tournament={tournament}
        leaguePlayers={leaguePlayers}
        match={match}
        players={players}
        canUpload={drive.canUpload}
      />
    </>
  )
}
