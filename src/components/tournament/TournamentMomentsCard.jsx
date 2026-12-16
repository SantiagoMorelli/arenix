import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import ClipsSheet from './ClipsSheet'
import { MarcadorLabel } from '../Marcador'
import { playersOfTeams } from '../../lib/clipPlayers'
import { useTournamentWithLogs } from '../../hooks/useLeagueLogs'

/**
 * Uploads that don't belong to a match: arrival, venue, warm-up, crowd,
 * drone, podium and the interviews after the final. Same upload queue and
 * Drive folders as match clips (drone → drone, interviews → entrevistas, the
 * rest → clips). One row that opens the sheet on its "What to film" counters.
 * Shown only to league admins and camera operators when Drive folders are on.
 */
export default function TournamentMomentsCard({ tournament, leaguePlayers, drive }) {
  const [open, setOpen] = useState(false)
  // The MVP counter reads the point logs: fetched the first time the sheet
  // opens, then kept (so closing it doesn't reset the counters mid-animation)
  const [wantLogs, setWantLogs] = useState(false)
  const { tournament: withLogs } = useTournamentWithLogs(tournament, { enabled: wantLogs })
  if (!drive?.enabled || !drive.canUpload || !tournament?.id) return null
  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setWantLogs(true) }}
        className="mx-4 mb-6 w-[calc(100%-2rem)] bg-surface rounded-[18px] border-0 px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer active:opacity-80"
      >
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <MarcadorLabel className="text-dim">Camera</MarcadorLabel>
          <span className="text-[16px] font-semibold text-text">Tournament moments</span>
          <span className="text-[13px] text-dim truncate">Arrival, crowd, drone, podium, interviews</span>
        </span>
        <ChevronRight size={20} className="text-dim shrink-0" />
      </button>
      <ClipsSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Tournament moments"
        label={`${tournament.name}: moments`}
        target={{ tournament: tournament.id }}
        tournament={withLogs || tournament}
        leaguePlayers={leaguePlayers}
        players={playersOfTeams(tournament, leaguePlayers)}
        canUpload
        countersReady={!!withLogs}
      />
    </>
  )
}
