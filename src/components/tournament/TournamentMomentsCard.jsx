import { useState } from 'react'
import { Clapperboard } from 'lucide-react'
import ClipsSheet from './ClipsSheet'
import { playersOfTeams } from '../../lib/clipPlayers'

/**
 * Uploads that don't belong to a match: arrival, venue, warm-up, crowd,
 * drone, podium and the interviews after the final. Same upload queue and
 * Drive folders as match clips (drone → drone, interviews → entrevistas, the
 * rest → clips). The sheet opens on its "What to film" counters.
 * Shown only to league admins and camera operators when Drive folders are on.
 */
export default function TournamentMomentsCard({ tournament, leaguePlayers, drive }) {
  const [open, setOpen] = useState(false)
  if (!drive?.enabled || !drive.canUpload || !tournament?.id) return null
  return (
    <div className="mx-4 mb-4 bg-surface rounded-[18px] px-4 py-4">
      <div className="text-[17px] font-semibold text-text leading-snug">Tournament moments</div>
      <div className="text-[13px] text-dim mt-0.5 mb-3">
        Arrival, the venue, crowd, drone, podium and the interviews after the final. Plays and reactions go in each match.
      </div>
      <button
        onClick={() => setOpen(true)}
        className="w-full h-11 rounded-[14px] bg-accent text-white font-bold text-[15px] flex items-center justify-center gap-2 border-0 cursor-pointer"
      >
        <Clapperboard size={17} /> Moments and what to film
      </button>
      <ClipsSheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${tournament.name}: moments`}
        target={{ tournament: tournament.id }}
        tournament={tournament}
        leaguePlayers={leaguePlayers}
        players={playersOfTeams(tournament, leaguePlayers)}
        canUpload
      />
    </div>
  )
}
