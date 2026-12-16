import { useState } from 'react'
import { Clapperboard, Lightbulb } from 'lucide-react'
import ClipsSheet from './ClipsSheet'
import ClipGuideSheet from './ClipGuideSheet'
import { playersOfTeams } from '../../lib/clipPlayers'

/**
 * Uploads that don't belong to a match: arrival, venue, warm-up, crowd,
 * drone, podium and the interviews of the day. Same upload queue and Drive
 * folders as match clips (drone → drone, interviews → entrevistas, the rest
 * → clips), plus the "What to film" guide.
 * Shown only to league admins and camera operators when Drive folders are on.
 */
export default function TournamentMomentsCard({ tournament, leaguePlayers, drive }) {
  const [open, setOpen] = useState(false)
  const [guide, setGuide] = useState(false)
  if (!drive?.enabled || !drive.canUpload || !tournament?.id) return null
  return (
    <div className="mx-4 mb-4 bg-surface rounded-[18px] px-4 py-4">
      <div className="text-[17px] font-semibold text-text leading-snug">Tournament moments</div>
      <div className="text-[13px] text-dim mt-0.5 mb-3">
        Arrival, the venue, crowd, drone, podium and interviews of the day. Match plays go in each match.
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setOpen(true)}
          className="flex-1 h-11 rounded-[14px] bg-accent text-white font-bold text-[15px] flex items-center justify-center gap-2 border-0 cursor-pointer"
        >
          <Clapperboard size={17} /> Moments
        </button>
        <button
          onClick={() => setGuide(true)}
          className="flex-1 h-11 rounded-[14px] bg-alt text-text font-semibold text-[15px] flex items-center justify-center gap-2 border-0 cursor-pointer"
        >
          <Lightbulb size={17} className="text-accent" /> What to film
        </button>
      </div>
      <ClipsSheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${tournament.name}: moments`}
        target={{ tournament: tournament.id }}
        tournamentId={tournament.id}
        players={playersOfTeams(tournament, leaguePlayers)}
        canUpload
      />
      <ClipGuideSheet open={guide} onClose={() => setGuide(false)} tournamentId={tournament.id} />
    </div>
  )
}
