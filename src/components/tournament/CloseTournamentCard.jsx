import { Lock } from 'lucide-react'
import { BigButton } from '../mixto/MixtoParts'
import { readyToClose } from '../../lib/tournament'

/**
 * CloseTournamentCard — admin-only prompt at the top of a running tournament
 * once its final (or, without a knockout, its last match) is played. The
 * button runs the same close as the ⋯ menu, with its confirmation.
 */
export default function CloseTournamentCard({ tournament, onClose, closing = false }) {
  const { ready, thirdPending } = readyToClose(tournament)
  if (!ready) return null

  return (
    <div className="mx-4 mb-4 bg-surface rounded-[18px] px-4 py-4">
      <div className="text-[17px] font-semibold text-text leading-snug">The final is done</div>
      <div className="text-[13px] text-dim mt-0.5 mb-3">
        {thirdPending
          ? "The 3rd-place match hasn't been played. Close now, or play it first."
          : 'Close the tournament to crown the champion and update everyone’s Elo.'}
      </div>
      <BigButton onClick={onClose} disabled={closing}>
        <span className="flex items-center justify-center gap-2">
          <Lock size={18} /> {closing ? 'Closing…' : 'Close tournament'}
        </span>
      </BigButton>
    </div>
  )
}
